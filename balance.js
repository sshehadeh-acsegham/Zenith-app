const homeScreen = document.getElementById('homeScreen');
const logScreen = document.getElementById('logScreen');
const reviewScreen = document.getElementById('reviewScreen');
const newsScreen = document.getElementById('newsScreen');
const psychologyScreen = document.getElementById('psychologyScreen');

const STARTING_BALANCE = 0;
const LOCAL_NEWS_URL = 'forex-news.json';
const FOREX_JSON_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const CACHE_KEY = 'forexNewsCache';
const CACHE_DURATION = 3600000; // 1 hour in milliseconds

function hideScreens() {
    homeScreen.classList.add('hidden');
    logScreen.classList.add('hidden');
    reviewScreen.classList.add('hidden');
    newsScreen.classList.add('hidden');
    psychologyScreen.classList.add('hidden');
}

function openLogTrade() {
    hideScreens();
    logScreen.classList.remove('hidden');
    setActiveNav('Journal');
}

function openReview() {
    hideScreens();
    reviewScreen.classList.remove('hidden');
    renderReviewList();
    setActiveNav('Journal');
}

function backToHome() {
    hideScreens();
    homeScreen.classList.remove('hidden');
    setActiveNav('Home');
}

function showHome() {
    backToHome();

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

function showNews() {
    hideScreens();
    newsScreen.classList.remove('hidden');
    setActiveNav('News');
    loadForexNews();
}

function showPsychology() {
    hideScreens();
    psychologyScreen.classList.remove('hidden');
    setActiveNav('Psychology');
}

function setActiveNav(label) {
    const navButtons = document.querySelectorAll('.nav-item');

    navButtons.forEach(function(button) {
        button.classList.remove('active');

        if (button.textContent.trim() === label) {
            button.classList.add('active');
        }
    });
}

function resetTrades() {
    localStorage.removeItem('trades');

    document.getElementById('entryCard').innerHTML = '<p>No trades journaled yet.</p>';
    document.getElementById('balanceValue').textContent = '$' + STARTING_BALANCE.toFixed(2);

    const reviewList = document.getElementById('reviewList');

    if (reviewList) {
        reviewList.innerHTML = '<p>No previous trades logged yet.</p>';
    }

    alert('Trade history reset. Balance is now $0.');
}

function saveTrade() {
    const form = document.querySelector('.log-form');
    const data = new FormData(form);

    const trade = {
        symbol: data.get('symbol'),
        longShort: data.get('longShort'),
        entry: data.get('entry'),
        exit: data.get('exit'),
        result: data.get('result'),
        emotion: data.get('emotion'),
        notes: data.get('notes'),
        date: new Date().toLocaleDateString()
    };

    let trades = JSON.parse(localStorage.getItem('trades')) || [];
    trades.push(trade);

    localStorage.setItem('trades', JSON.stringify(trades));

    updateJournal(trade);
    updateBalance(trades);
    renderReviewList();

    form.reset();

    alert('Trade saved!');
    backToHome();
}

function updateJournal(trade) {
    document.getElementById('entryCard').innerHTML = `
        <div class="entry-header">
            <span class="entry-market">${trade.symbol}</span>
            <span class="entry-date">${trade.date}</span>
        </div>

        <div class="entry-title">${trade.symbol}</div>

        <div class="entry-details">
            <div><span class="entry-key">Long/Short:</span> ${trade.longShort}</div>
            <div><span class="entry-key">Entry:</span> ${trade.entry}</div>
            <div><span class="entry-key">Exit:</span> ${trade.exit}</div>
            <div><span class="entry-key">Result:</span> ${trade.result}</div>
        </div>
    `;
}

function updateBalance(trades) {
    let balance = STARTING_BALANCE;

    trades.forEach(function(trade) {
        const result = parseFloat(String(trade.result).replace(/[^\d.-]/g, '')) || 0;
        balance += result;
    });

    document.getElementById('balanceValue').textContent = '$' + balance.toFixed(2);
}

function renderReviewList() {
    const reviewList = document.getElementById('reviewList');
    const trades = JSON.parse(localStorage.getItem('trades')) || [];

    if (!reviewList) {
        return;
    }

    if (trades.length === 0) {
        reviewList.innerHTML = '<p>No previous trades logged yet.</p>';
        return;
    }

    reviewList.innerHTML = trades.slice().reverse().map(function(trade) {
        return `
            <div class="entry-card review-card">
                <div class="entry-header">
                    <span class="entry-market">${trade.symbol}</span>
                    <span class="entry-date">${trade.date}</span>
                </div>

                <div class="entry-details">
                    <div><span class="entry-key">Long/Short:</span> ${trade.longShort}</div>
                    <div><span class="entry-key">Entry:</span> ${trade.entry}</div>
                    <div><span class="entry-key">Exit:</span> ${trade.exit}</div>
                    <div><span class="entry-key">Result:</span> ${trade.result}</div>
                    <div><span class="entry-key">Emotion:</span> ${trade.emotion || 'Not added'}</div>
                    <div><span class="entry-key">Notes:</span> ${trade.notes || 'No notes'}</div>
                </div>
            </div>
        `;
    }).join('');
}

async function loadForexNews() {
    const homeContainer = document.getElementById('forexNewsList');
    const fullContainer = document.getElementById('forexNewsListFull');

    showLoadingNews(homeContainer);
    showLoadingNews(fullContainer);

    try {
        let data = await fetchForexData();
        cacheForexData(data);

        if (!Array.isArray(data) || data.length === 0) {
            throw new Error('No data received');
        }

        const now = new Date();

        let events = data.filter(function(event) {
            const eventDate = new Date(event.date);
            const impact = event.impact ? event.impact.toLowerCase() : '';
            
            return eventDate >= now && 
                   (impact.indexOf('high') !== -1 || impact.indexOf('medium') !== -1);
        });

        events = events.sort(function(a, b) {
            const aIsHigh = a.impact && a.impact.toLowerCase().indexOf('high') !== -1;
            const bIsHigh = b.impact && b.impact.toLowerCase().indexOf('high') !== -1;
            
            if (aIsHigh && !bIsHigh) return -1;
            if (!aIsHigh && bIsHigh) return 1;
            return 0;
        });

        events = events.slice(0, 8);

        if (events.length === 0) {
            events = data.filter(function(event) {
                const impact = event.impact ? event.impact.toLowerCase() : '';
                return impact.indexOf('high') !== -1 || impact.indexOf('medium') !== -1;
            }).slice(0, 8);
        }

        renderNews(events, homeContainer, fullContainer);
    } catch (error) {
        console.error('News fetch failed. Showing sample news instead:', error);

        const fallbackNews = [
            {
                country: 'USD',
                impact: 'High',
                title: 'Federal Reserve Interest Rate Decision',
                date: new Date(),
                forecast: '5.50%',
                previous: '5.25%'
            },
            {
                country: 'USD',
                impact: 'Medium',
                title: 'US Jobless Claims Report',
                date: new Date(),
                forecast: '205K',
                previous: '200K'
            }
        ];

        renderNews(fallbackNews, homeContainer, fullContainer);
    }
}

async function fetchForexData() {
    let data;
    let version = 1;

    try {
        const response = await fetch(LOCAL_NEWS_URL);
        if (response.ok) {
            const jsonData = await response.json();
            
            if (jsonData.events && Array.isArray(jsonData.events)) {
                version = jsonData.version || 1;
                data = jsonData.events;
            } else if (Array.isArray(jsonData)) {
                data = jsonData;
            }
            
            if (data) {
                data._version = version;
                console.log('Loaded local forex news data (version ' + version + ')');
                return data;
            }
        }
    } catch (e) {
        console.log('Local file not available, trying API...');
    }

    try {
        await new Promise(resolve => setTimeout(resolve, 500));

        const response = await fetch(FOREX_JSON_URL, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
            }
        });

        if (!response.ok) {
            throw new Error('HTTP Error: ' + response.status);
        }

        const jsonData = await response.json();
        
        if (jsonData.events && Array.isArray(jsonData.events)) {
            data = jsonData.events;
            version = jsonData.version || 1;
        } else if (Array.isArray(jsonData)) {
            data = jsonData;
        }
        
        if (data) {
            data._version = version;
            console.log('Loaded live ForexFactory data (version ' + version + ')');
            return data;
        }
    } catch (e) {
        console.error('API fetch failed:', e);
        throw e;
    }
}

function cacheForexData(data) {
    try {
        const version = data._version || 1;
        
        localStorage.setItem(CACHE_KEY, JSON.stringify({
            events: data,
            version: version,
            localVersion: version,
            timestamp: Date.now()
        }));
    } catch (e) {
        console.warn('Could not cache data:', e);
    }
}

function renderNews(events, homeContainer, fullContainer) {
    const newsHtml = events.map(function(event) {
        const eventDate = event.date ? new Date(event.date) : new Date();

        const eventTime = eventDate.toLocaleString([], {
            weekday: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });

        const impactClass = getImpactClass(event.impact);

        return `
            <div class="news-item">
                <div class="impact-dot ${impactClass}"></div>

                <div class="news-content">
                    <div class="news-topline">
                        <span class="news-country">${event.country || '-'}</span>
                        <span class="news-impact">${event.impact || 'Unknown'} Impact</span>
                    </div>

                    <h2>${event.title || 'Untitled event'}</h2>

                    <p>
                        ${eventTime}<br>
                        Forecast: ${event.forecast || '-'} |
                        Previous: ${event.previous || '-'}
                    </p>
                </div>
            </div>
        `;
    }).join('');

    if (homeContainer) {
        homeContainer.innerHTML = newsHtml;
    }

    if (fullContainer) {
        fullContainer.innerHTML = newsHtml;
    }
}

function showLoadingNews(container) {
    if (!container) {
        return;
    }

    container.innerHTML = `
        <div class="news-item">
            <div class="impact-dot impact-loading"></div>
            <div>
                <h2>Loading ForexFactory news...</h2>
                <p>Fetching this week's economic calendar.</p>
            </div>
        </div>
    `;
}

function getImpactClass(impact) {
    if (!impact) {
        return 'impact-low';
    }

    const value = impact.toLowerCase();

    if (value.indexOf('high') !== -1) {
        return 'impact-high';
    }

    if (value.indexOf('medium') !== -1) {
        return 'impact-medium';
    }

    if (value.indexOf('low') !== -1) {
        return 'impact-low';
    }

    return 'impact-low';
}

window.onload = function() {
    const trades = JSON.parse(localStorage.getItem('trades')) || [];

    if (trades.length > 0) {
        updateJournal(trades[trades.length - 1]);
        updateBalance(trades);
    } else {
        document.getElementById('entryCard').innerHTML = '<p>No trades journaled yet.</p>';
        document.getElementById('balanceValue').textContent = '$' + STARTING_BALANCE.toFixed(2);
    }

    loadForexNews();
};
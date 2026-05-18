#!/usr/bin/env python3
import json
import urllib.request
from datetime import datetime, timedelta

FOREX_FACTORY_API = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json'
OUTPUT_FILE = 'forex-news.json'

def fetch_forex_calendar():
    try:
        print("Fetching ForexFactory calendar...")
        req = urllib.request.Request(
            FOREX_FACTORY_API,
            headers={'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            data = json.loads(response.read().decode('utf-8'))
            print(f"✓ Got {len(data)} events from ForexFactory")
            return data
    except Exception as e:
        print(f"✗ Failed to fetch calendar: {e}")
        return None

def filter_important_events(events):
    filtered = []
    
    for event in events:
        impact = event.get('impact', '').lower()
        if 'high' in impact or 'medium' in impact:
            filtered.append({
                'id': len(filtered) + 1,
                'country': event.get('country', '-'),
                'impact': event.get('impact', 'Unknown'),
                'title': event.get('title', 'Untitled event'),
                'date': event.get('date', ''),
                'forecast': event.get('forecast', '-'),
                'previous': event.get('previous', '-')
            })
    
    filtered.sort(key=lambda x: (
        'high' not in x['impact'].lower(),
        x['date']
    ))
    
    return filtered

def save_to_json(events):
    try:
        with open(OUTPUT_FILE, 'w') as f:
            json.dump(events, f, indent=2)
        print(f"✓ Saved {len(events)} events to {OUTPUT_FILE}")
        return True
    except IOError as e:
        print(f"✗ Failed to save file: {e}")
        return False

def main():
    print("=" * 50)
    print("Forex Factory Calendar Updater")
    print("=" * 50)
    
    events = fetch_forex_calendar()
    if not events:
        print("\nFallback: Using cached data from previous update")
        return False
    
    filtered = filter_important_events(events)
    print(f"✓ Filtered to {len(filtered)} important events (High + Medium impact)")
    
    if save_to_json(filtered):
        print("\n✓ Calendar updated successfully!")
        return True
    else:
        print("\n✗ Failed to update calendar")
        return False

if __name__ == '__main__':
    try:
        success = main()
        exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n\nCancelled by user")
        exit(1)

# 🧭 Nomad Planner

A personal planner for months on the road, starting with Brazil (30 Jan – 30 Apr 2027).

## What it does
- **Calendar** of the whole trip: stays shown as coloured bars, flights and trips on their day, and nights with nowhere to sleep highlighted in red.
- **Stays, flights and trips** you can add, edit and delete. Click any day in the calendar to add something on that date.
- **Map** with numbered stops, the route between them and the distance for each leg (straight line).
- **Bookings & budget**: what's booked and what's still an estimate, a list of stays still to book with **Search Airbnb / Search Booking.com** links that already have your dates filled in, and the confirmation number and link for each booking.

## Where the data lives
Everything is saved in the browser you use it in. Use ⚙︎ → **Export my plan** to keep a backup file, and **Import** to load it on another computer.

Airbnb and Booking.com don't let outside apps read your reservations, so bookings are added by hand: paste the confirmation link and number into the stay.

## Run it locally
From this folder:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.

No install and no account needed. The map uses OpenStreetMap and place search uses OpenStreetMap's Nominatim service.

# Bonaire Dive Site Selector

An interactive Bonaire dive log built for GitHub Pages. Click any dive site on the map, add the dates you dove it, and keep logging the same site as many times as you want.

## What it does

- Shows Bonaire on an interactive map
- Includes a starter list of popular Bonaire dive sites
- Lets you add custom sites anywhere on the island map
- Saves unlimited dive dates for each site
- Lets you create named trips and log dives into the current trip
- Can hide sites you have already dove so the map shows what is left
- Stores your data in the browser with export and import support
- Includes a second planning-focused guide page with Klein Bonaire sites, difficulty notes, and travel estimates from Delfins Beach Resort

## Run it locally

Because the app uses browser storage and external map assets, it works best from a local web server instead of opening the HTML file directly.

If you have Python installed:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## Pages in this repo

- `index.html` is the dive logging version
- `index.html` now supports trip-based logging plus a hide-visited-sites map filter
- `guide.html` is the planning guide version with richer site details

## Publish on GitHub Pages

1. Push these files to a GitHub repository.
2. In the repository, open `Settings` > `Pages`.
3. Under `Build and deployment`, choose `Deploy from a branch`.
4. Select your main branch and the `/ (root)` folder.
5. Save, then wait for GitHub Pages to publish the site.

## Data notes

- Dive logs and custom sites are saved in your browser's local storage.
- Use `Export log` to back up your data.
- Use `Import log` to restore a backup on another device.
- The included site list is a starter set, and you can add any other Bonaire site you want directly on the map.
- The guide page uses planning estimates for difficulty, depth, and travel time, so it is best used as a trip-planning helper rather than as a substitute for same-day local conditions.

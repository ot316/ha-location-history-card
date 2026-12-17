# Location History Card for Home Assistant

<img src="custom_components/location_history_card/brand/icon.png" alt="Location History Card icon" width="112" height="112">

Replay the positions Home Assistant Recorder saved for people and device trackers. The card uses Home Assistant's map, fills a Panel view, and lets you scrub the day or play back a selected time range.

[![Open Location History Card in Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=tellok&repository=ha-location-history-card&category=integration)

**Common uses**

- **Make a travel route guide.** Let Home Assistant record your route as you travel, then use the card to retrace your stops and map out a route guide to share with friends.
- **Revisit an outing.** Replay a hike, bike ride, or road trip to see where you went and when you stopped.
- **See when you met up.** View your track alongside a family member's or friend's on the same timeline to see where and when your routes came together.

> [!TIP]
> **See your family and friends on the map.** The [ha-apple-find](https://github.com/tellok/ha-apple-find) integration automatically updates locations in Home Assistant for family members and friends who share their location with you through Apple Find My. Use this card to see their latest recorded locations and replay their routes.

## Screenshots

These screenshots use fictional people and tracks around Central Park.

### Desktop Panel

![The desktop Panel view, with three colored tracks on the map and a shared timeline below](docs/images/desktop.webp)

### Playback range

![Timeline with three movement rows, an orange range bounded by draggable handles, and a blue playhead](docs/images/timeline.webp)

### Mobile Panel

<img src="docs/images/mobile.webp" alt="The mobile Panel view in dark mode, with a map above the timeline and playback controls" width="360">

## Install

Requires Home Assistant 2026.11.1 or later, with the built-in Marketplace.

1. Open **Settings → Marketplace** and search for **Location History Card**. If it does not appear, choose **Add from link** and enter `https://github.com/tellok/ha-location-history-card`.
2. Install **Location History Card**. Restart Home Assistant if prompted.
3. Go to **Settings → Devices & services → Add integration → Location History Card**. The integration registers the JavaScript module automatically when Lovelace resources are managed in storage mode.
4. Refresh the dashboard and add **Location History** from the card picker. For a full-screen map, use a **Panel** view with one card.

If you already have a local installation with the `location_history_card` domain, install the Marketplace release over it. Home Assistant reuses the existing integration entry, and the card type stays `custom:location-history-card`.

## Use the card

The minimum manual card configuration is:

```yaml
type: custom:location-history-card
```

The card replays recorded coordinates for `device_tracker` entities and `person` entities linked to a tracker that provides coordinates. It includes people automatically and shows people linked to trackers that report coordinates or identify themselves as GPS trackers by default. In a storage-mode dashboard, administrators can open the card's settings with the cog button to add device trackers, remove people from the card or change its other settings. Use the eye beside an entity to toggle its map and timeline visibility. Your browser remembers those choices for your Home Assistant account.

Whenever the card needs initials, it splits the display name using the same rules. English and other space-separated scripts use whitespace to separate name parts. Chinese, Japanese, Korean, Thai, Lao, Khmer, and Burmese scripts count each displayed character as a part, keeping attached marks with their character. For example, `John Smith` has two parts and `欧阳小明` has four. The card keeps the order of the display name.

Person and device tracker markers show the entity's current Home Assistant avatar when available, even during playback. A single visible marker without a current avatar shows the full name. With multiple visible markers, a text marker uses the first part's initial. That is the given name's initial in given-name-first order (`John Smith` → `J`) or the first character of the surname in Chinese surname-first order (`欧阳小明` → `欧`). When text markers share an initial:

- Names in space-separated scripts such as English show the complete given name, including any middle names. The last part is treated as the surname when the name has two or more parts. If the given names match, the map shows the full names with their surnames.
- Names containing characters from the character-based scripts above use an initial from each name part. If the resulting initials match, the map shows the full name.

When an entity has no current name, the card can use the name saved with its location history. Nearby markers cluster together. Select a cluster to reach its members, including people recorded at the same location.

The date range picker defaults to today in Home Assistant’s configured time zone. Choose a preset or select dates on the calendar. **Time** jumps to a specific time on the date shown at the playhead. The playback handles start at the first and last detected movement among visible tracks. If there is no detected movement, they use the first and last recorded positions on the visible tracks. The playhead opens at the latest recorded time, limited by the playback handles.

The card loads the internal `ha-date-range-picker` component through Home Assistant’s Energy date selection card. If the component cannot load, the card uses a single-day date field and logs a warning in the browser console.

The inner edges of the orange handles define the playback interval. At the outermost positions, those edges line up with the start and end of the date selection. Drag the playhead or enter a time to seek within the interval. At the right handle or the latest recorded position, **Play** starts from the left handle. The reset button restores the default handles. During playback or when you seek, the map keeps visible avatars and name markers in view. It smoothly pans at the current zoom when they fit together and zooms out with extra space around their markers when needed. The timeline adjusts tick spacing to the displayed date span. Dragging the same distance covers more time over longer spans. Playback speed stays the same across date spans. Faded tracks give context outside the playback interval. **Fit selected time range** frames the recorded points within the interval for the visible entities.

When the selected dates include today, the card refreshes Recorder history in the background about every 30 seconds. The playhead and right handle advance together when both are parked at the previous end of detected movement and a newer movement is detected. Stationary updates leave both controls in place. If no movement has been detected, the initial recorded endpoint (or the start of the date range if there are no records) stays in place until the first detected movement.

While following the latest time, the map adjusts to keep all visible entities' trails in view. After you change the map view, live updates keep your chosen view until the map repositions to follow a timeline adjustment.

Open **Save map as PNG** (camera icon) to save the current map viewport. The legend shows each entity's trail color and trip distance by default. The distance is the sum of the segments between consecutive GPS samples within the selected playback range. Select **Hide trip distance** to omit it. The dialog also lets you hide names or avatars in the legend and on map markers. Saving pauses playback. Images from external servers must allow canvas use through CORS.

Open **Export selected tracks** (download icon), choose **CSV**, **Google Earth (KML)**, or **GPX**, and optionally hide entity IDs in filenames. The orange handles set the time range and the eye buttons select the entities. Each visible entity gets its own file, even if it has no GPS samples in the range. Multiple files download together in a ZIP. Filenames show the entity ID or a track number, plus the range endpoints in the Home Assistant time zone with UTC offsets. All three formats export only UTC timestamps, latitude, and longitude. To replay a KML track, open it in Google Earth Pro and use its time slider.

You can optionally add these card settings:

```yaml
type: custom:location-history-card
entities:
  - device_tracker.example_phone
excluded_people:
  - person.example
movement_threshold: 50
show_trails: true
show_distance: true
distance_unit: auto
show_zones: true
zoom_to_playback: false
```

`movement_threshold` is the minimum displacement in metres used to identify movement periods on the timeline. The map draws consecutive distinct positions with straight lines.

Each visible entity's name shows its distance travelled within the playback range: the sum of the segments between consecutive GPS samples between the orange handles, the same figure as in map screenshots. It updates as you move the handles or change the dates. On narrow cards the distance wraps under the name. Set `show_distance: false` to hide it. `distance_unit` is `auto` (Home Assistant's unit system: kilometres, or miles for imperial), `km` or `mi`. Short distances use metres or feet. The same unit is used in map screenshots.

Home Assistant zones are drawn on the map the same way as on Home Assistant's Map card (passive zones greyed). On the timeline, each entity's time in a zone is shown as a band in the zone colour with the zone's icon and name, behind the movement bars. The zone comes from the state Home Assistant recorded at the time (`home` or the zone's name), so moving or renaming a zone later doesn't change past stays. Stays in the same zone less than five minutes apart are joined, and stays shorter than a minute (passing through a zone) aren't shown. Hover or tap a band for its times and duration. Set `show_zones: false` to hide zones on both.

`zoom_to_playback` (off by default) zooms the timeline and the map into the playback interval when you let go of an orange handle, which makes a short trip easier to scrub on a phone. The reset button zooms back out to the dates shown.

## Apple Find location archive

Home Assistant Recorder is the card's default history source. [Apple Find](https://github.com/tellok/ha-apple-find) is optional. When a compatible Apple Find integration is already loaded, the card can fill the earlier part of a selected range that Recorder does not cover. This works for Apple Find trackers and people linked to a single Apple Find tracker.

If Apple Find reports that its database is unavailable, the card logs one warning in the browser console and uses Recorder alone for the rest of that dashboard session. Reload the dashboard after Apple Find's archive is available again.

## Development

`npm test` (Node 18 or later, no extra dependencies) runs the unit tests in `tests/` for the card's helpers: dates and time zones, track export (CSV, GPX, KML, ZIP), marker labels, history loading and movement detection. The tests import the card itself, so new helpers can be covered by exporting them and adding a test.

Licensed under the [MIT License](LICENSE).

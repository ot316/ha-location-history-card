const tag = "location-history-card";
const sampleColors = ["#007bc2", "#d45727", "#00866c", "#8856c9", "#b63477", "#657b16", "#a66a14", "#3e60bd"];
const speeds = [1, 5, 15, 60];
const defaultMovementThreshold = 50;
const maxMovementGap = 600;
const historyRefreshInterval = 30_000;
const secondsPerDay = 86400;
const historyBatchSpan = 7 * secondsPerDay;
const tickSteps = [
  1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800,
  ...[1, 2, 3, 4, 6, 8, 12].map((hours) => hours * 3600),
  ...[1, 2, 3, 7, 14].map((days) => days * secondsPerDay),
];
const visibilityEvent = `${tag}:visibility-changed`;
const compactTrailPoint = { radius: 2.5, stroke: 0.5 };
const markerLabelAttribute = "location_history_marker_label";
const nameSegmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : undefined;
const unspacedNameCharacter = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}\p{scx=Thai}\p{scx=Lao}\p{scx=Khmer}\p{scx=Myanmar}]/u;
const panelSizing = new WeakMap();
let warnedAboutDateRangePicker = false;
const copy = {
  en: {
    title: "Location history", date: "Date", time: "Time", play: "Play", pause: "Pause",
    timeline: "Timeline", speed: "Playback speed", trails: "Show paths", fit: "Fit selected time range",
    refresh: "Reload history", loading: (percent) => `Loading location history… ${percent}`,
    mapError: "The Home Assistant map could not load.",
    error: "Could not load location history.", noHistory: "No GPS history for the selected dates.",
    noPosition: "No recorded location at this time.", hidden: "Use an eye button to show a location.",
    config: "When provided, entities must be a list of person or device_tracker entities.",
    invalidTime: "This time does not exist on the selected date.",
    rangeStart: "Playback start", rangeEnd: "Playback end", resetRange: "Reset playback range",
    zoomToPlayback: "Zoom into the playback range",
    movement: "Recorded movement", noMovement: "No detected movement",
    thresholdError: "movement_threshold must be a positive number in meters.",
    noEntities: "No people or device trackers are available.",
    noGps: "No current GPS coordinates. Historical locations can still be shown.",
    trackers: "Additional device trackers", threshold: "Movement threshold (m)",
    peopleAuto: "People are added automatically. Remove anyone you want to exclude from this card.",
    visibility: "Visibility", show: "Show", hide: "Hide",
    manage: "Card settings", people: "Observed people",
    saveMap: "Save map as PNG", exportTracks: "Export selected tracks",
    hideNames: "Hide names", hideAvatars: "Hide avatars", anonymousFiles: "Hide entity IDs in filenames",
    hideDistance: "Hide trip distance",
    distanceUnit: "Distance unit", distanceAuto: "Automatic (Home Assistant units)",
    kilometers: "Kilometres", miles: "Miles", showDistance: "Show distance travelled",
    distanceUnitError: "distance_unit must be auto, km or mi.",
    distanceTravelled: (distance) => `Distance travelled in the playback range: ${distance}`,
    showZones: "Show zones",
    duration: (hours, minutes) => hours ? `${hours} h ${minutes} m` : `${minutes} m`,
    trackNumber: (number) => `Track ${number}`,
    format: "Format", cancel: "Cancel", save: "Save PNG", download: "Download",
    screenshotError: "Could not save the map image. Wait for the map to load and try again.",
    trackExportError: "Could not export the selected tracks.",
    excludedPeopleConfig: "excluded_people must be a list of person entities.",
  },
  zh: {
    title: "位置历史", date: "日期", time: "时间", play: "播放", pause: "暂停",
    timeline: "时间轴", speed: "播放速度", trails: "显示路径", fit: "聚焦选中时段",
    refresh: "重新读取历史", loading: (percent) => `正在读取位置历史… ${percent}`,
    mapError: "无法加载 Home Assistant 地图。",
    error: "无法读取位置历史。", noHistory: "所选日期没有可用的 GPS 记录。",
    noPosition: "这个时间点还没有位置记录。", hidden: "点击眼睛按钮显示实体位置。",
    config: "entities 如有填写，必须是 person 或 device_tracker 实体列表。",
    invalidTime: "所选日期没有这个时间。",
    rangeStart: "回放起点", rangeEnd: "回放终点", resetRange: "重置回放范围",
    zoomToPlayback: "放大到播放区间",
    movement: "移动记录", noMovement: "未检测到移动",
    thresholdError: "movement_threshold 必须是以米为单位的正数。",
    noEntities: "没有可用的人员或设备追踪器。",
    noGps: "当前没有 GPS 坐标，仍可查看已有的历史位置。",
    trackers: "额外设备追踪器", threshold: "移动阈值（米）",
    peopleAuto: "人员会自动加入。可在这里移除这张卡片无需观测的人员。",
    visibility: "可见性", show: "显示", hide: "隐藏",
    manage: "卡片设置", people: "观测人员",
    saveMap: "保存地图为 PNG", exportTracks: "导出选中时段的轨迹",
    hideNames: "隐藏姓名", hideAvatars: "隐藏头像", anonymousFiles: "隐藏文件名中的实体 ID",
    hideDistance: "隐藏行程距离",
    distanceUnit: "距离单位", distanceAuto: "自动（Home Assistant 单位）",
    kilometers: "公里", miles: "英里", showDistance: "显示行驶距离",
    distanceUnitError: "distance_unit 必须为 auto、km 或 mi。",
    distanceTravelled: (distance) => `播放范围内的行驶距离：${distance}`,
    showZones: "显示区域",
    duration: (hours, minutes) => hours ? `${hours} 小时 ${minutes} 分钟` : `${minutes} 分钟`,
    trackNumber: (number) => `轨迹 ${number}`,
    format: "格式", cancel: "取消", save: "保存 PNG", download: "下载",
    screenshotError: "无法保存地图图片。请等待地图加载后重试。",
    trackExportError: "无法导出选中的轨迹。",
    excludedPeopleConfig: "excluded_people 必须是 person 实体列表。",
  },
};

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host { display: block; width: 100%; min-width: 0; color: var(--primary-text-color); }
    :host([panel]) { height: 100%; min-height: 0; max-width: 100%; }
    ha-card { display: flex; flex-direction: column; box-sizing: border-box; overflow: hidden; height: 100%; }
    .map-area { position: relative; flex: 1; min-height: 0; background: var(--secondary-background-color); }
    :host(:not([panel])) .map-area { min-height: clamp(280px, 58dvh, 640px); }
    ha-map { position: absolute; inset: 0; width: 100%; height: 100%; }
    ha-map::part(marker) { line-height: 1; overflow-wrap: anywhere; }
    .message { z-index: 2; position: absolute; inset-inline-start: 12px; bottom: 32px;
      max-width: calc(100% - 24px); box-sizing: border-box; padding: 8px 12px;
      border: 1px solid var(--divider-color); border-radius: var(--ha-border-radius-md, 8px);
      box-shadow: var(--ha-box-shadow-s); background: var(--card-background-color); pointer-events: none; }
    .message[hidden] { display: none; }
    .controls { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px;
      padding: 10px clamp(12px, 2vw, 24px) 12px;
      border-top: 1px solid var(--divider-color); }
    .toolbar, .actions, .scale, .field, .playback-controls { display: flex; align-items: center; }
    .toolbar { gap: 8px 16px; flex-wrap: wrap; }
    .playback-controls { gap: 8px; }
    .actions { margin-inline-start: auto; gap: 2px; flex-wrap: wrap; max-width: 100%; }
    #export-status { color: var(--error-color); font-size: var(--ha-font-size-s, 13px); }
    #export-status:empty { position: absolute; }
    dialog { box-sizing: border-box; inline-size: min(380px, calc(100% - 32px)); max-block-size: calc(100% - 32px);
      padding: 24px; border: 0; border-radius: var(--ha-border-radius-lg, 16px);
      color: var(--primary-text-color); background: var(--card-background-color, Canvas);
      box-shadow: var(--ha-box-shadow-l, 0 12px 36px #0004); font: inherit; }
    dialog::backdrop { background: #0007; }
    dialog h2 { margin: 0 0 16px; font-size: var(--ha-font-size-xl, 20px); }
    dialog form { display: grid; gap: 14px; }
    dialog label { display: flex; align-items: center; gap: 10px; min-block-size: 26px; }
    dialog input { margin: 0; inline-size: 17px; block-size: 17px; accent-color: var(--primary-color); }
    dialog select { min-block-size: 36px; min-inline-size: 0; flex: 1; font: inherit; color: inherit;
      background: var(--card-background-color, Canvas); border: 1px solid var(--divider-color);
      padding-inline: 8px; border-radius: 6px; }
    .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-block-start: 6px; }
    .dialog-actions button { min-block-size: 40px; padding: 0 16px; border: 0; border-radius: 999px; font: inherit;
      font-weight: 600; color: inherit; background: transparent; cursor: pointer; }
    .dialog-actions button[type="submit"] { color: var(--text-primary-color, white);
      background: var(--primary-color, #007bc2); }
    #manage-entities[hidden] { display: none; }
    .title { margin: 0; font-size: var(--ha-font-size-l, 16px); font-weight: var(--ha-font-weight-medium, 500); }
    .field { gap: 6px; font-size: var(--ha-font-size-s, 13px); color: var(--secondary-text-color); }
    .field ha-input { --ha-input-padding-bottom: 0px; }
    #date { inline-size: 9rem; }
    #time { inline-size: 8.25rem; }
    #date-field[hidden], #dates[hidden] { display: none; }
    #dates { min-inline-size: 0; max-inline-size: 100%; }
    #speed-button { --ha-button-border-radius: var(--ha-border-radius-md); }
    #speed-button ha-icon { --mdc-icon-size: 16px; }
    button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .history-timeline { --label-width: clamp(108px, 16%, 175px); --handle-width: 16px;
      --trim-inset: calc(var(--handle-width) + 1px); min-width: 0; padding-top: 18px; touch-action: pan-y; }
    .timeline-plot { position: relative; isolation: isolate; }
    .timeline-reference { position: absolute; z-index: 1; inset-block: 0; inset-inline-end: var(--trim-inset);
      inset-inline-start: calc(var(--label-width) + var(--trim-inset)); pointer-events: none; }
    .tick-grid { position: absolute; inset: 0; }
    .time-tick { position: absolute; inset-block: 0; border-left: 1px solid
      color-mix(in srgb, var(--secondary-text-color) 24%, transparent); }
    .time-tick span { position: absolute; bottom: 100%; left: 0; transform: translateX(-50%); white-space: nowrap;
      padding-bottom: 2px; color: var(--secondary-text-color); font-size: var(--ha-font-size-xs, 12px);
      font-variant-numeric: tabular-nums; }
    .time-tick:first-child span { transform: none; }
    .movement { max-height: min(24dvh, 180px); overflow: auto; scrollbar-width: none; }
    .movement-row, .trim-row { display: grid; grid-template-columns: var(--label-width) minmax(0, 1fr); align-items: center; }
    .movement-row { min-height: 30px; }
    .movement-track, .trim, .scale { margin-inline: var(--trim-inset); direction: ltr; }
    .movement-track { position: relative; height: 8px; border-radius: 999px; background: var(--divider-color); }
    .movement-row[data-hidden] .movement-track { visibility: hidden; }
    .movement-track[title] { cursor: ew-resize; }
    .movement-segment { position: absolute; top: 0; bottom: 0; min-width: 2px;
      border-radius: inherit; background: var(--entity-color); }
    /* Zones (show_zones): a taller track, with time spent in each zone as a labelled band in the
       zone colour of Home Assistant's map; movement stays in the entity's colour on top. */
    .movement[data-zones] .movement-track { height: 16px; }
    .zone-stay { position: absolute; top: 0; bottom: 0; min-width: 2px; box-sizing: border-box;
      display: flex; align-items: center; gap: 2px; padding-inline: 3px; overflow: hidden; border-radius: 4px;
      container-type: inline-size; color: var(--primary-text-color); font-size: 10px; line-height: 1;
      background: color-mix(in srgb, var(--accent-color, #ff9800) 24%, transparent);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent-color, #ff9800) 55%, transparent); }
    .zone-stay.passive { background: color-mix(in srgb, var(--secondary-text-color) 16%, transparent);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--secondary-text-color) 40%, transparent); }
    .zone-stay ha-icon { --mdc-icon-size: 11px; flex-shrink: 0; }
    .zone-stay .zone-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    @container (max-width: 34px) { .zone-stay .zone-name { display: none; } }
    @container (max-width: 15px) { .zone-stay ha-icon { display: none; } }
    .trim { grid-column: 2; position: relative; height: 36px; margin-top: 3px; touch-action: none; cursor: crosshair;
      --trim-color: var(--warning-color, #f4b942); }
    .trim[aria-disabled="true"] { opacity: 0.5; cursor: default; }
    .trim::before { content: ""; position: absolute; inset: 5px 0; border-radius: 6px;
      background: var(--secondary-background-color); border: 1px solid var(--divider-color); }
    .selection { position: absolute; inset: 5px calc(100% - var(--clip-end)) 5px var(--clip-start);
      border-block: 2px solid var(--trim-color);
      background: color-mix(in srgb, var(--trim-color) 23%, var(--card-background-color)); pointer-events: none; }
    .trim-control { position: absolute; z-index: 2; padding: 0; border: 0; appearance: none; }
    .trim-handle { top: 3px; bottom: 3px; width: var(--handle-width); background: var(--trim-color); cursor: ew-resize; }
    /* The selected time meets the inward-facing edge of each handle. */
    #range-start { left: var(--clip-start); transform: translateX(-100%); border-radius: 6px 0 0 6px; }
    #range-end { left: var(--clip-end); border-radius: 0 6px 6px 0; }
    .trim-handle::before { content: ""; display: block; margin: auto; width: 3px; height: 12px;
      border-inline: 1px solid rgba(0, 0, 0, 0.6); }
    .playhead-guide { position: absolute; inset-block: 0; left: var(--playhead);
      width: 24px; transform: translateX(-50%); padding: 0; border: 0; background: transparent;
      pointer-events: auto; touch-action: none; cursor: ew-resize; }
    .playhead-guide::before { content: ""; position: absolute; inset-block: 0; left: 50%;
      width: 3px; transform: translateX(-50%); background: var(--primary-color);
      box-shadow: 0 0 0 1px var(--card-background-color); }
    .playhead-guide:focus-visible { outline: none; }
    .playhead-guide:focus-visible:not([data-pointer-focus])::after {
      content: ""; position: absolute; inset-block-start: 0; left: 50%;
      width: 9px; height: 9px; transform: translateX(-50%); border-radius: 50%;
      background: var(--primary-color); box-shadow: 0 0 0 1px var(--card-background-color);
    }
    .playhead-guide:disabled { opacity: 0.5; pointer-events: none; }
    .trim-control:focus-visible { z-index: 3; }
    .scale-row { padding-inline-start: var(--label-width); }
    .scale { justify-content: space-between; gap: 6px; color: var(--secondary-text-color);
      font-size: var(--ha-font-size-xs, 12px); font-variant-numeric: tabular-nums; }
    .scale > * { min-width: 0; overflow-wrap: anywhere; }
    output { color: var(--primary-text-color); font-weight: var(--ha-font-weight-medium, 500); }
    .visibility { display: flex; gap: 6px; align-items: center; min-width: 0; min-height: 30px;
      font: inherit; font-size: var(--ha-font-size-s, 13px); text-align: start; color: var(--primary-text-color);
      border: 0; padding: 0 4px; border-radius: 6px; background: transparent; cursor: pointer; }
    .visibility[aria-pressed="false"], .visibility .eye { color: var(--secondary-text-color); }
    .visibility[aria-pressed="true"] .eye { color: var(--primary-color); }
    .visibility:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
    .visibility ha-icon { --mdc-icon-size: 13px; flex-shrink: 0; }
    .visibility .tracker-warning { color: var(--warning-color); }
    .visibility .tracker-warning[hidden] { display: none; }
    .entity-color { flex: 0 0 8px; height: 8px; border-radius: 50%; background: var(--entity-color); }
    .movement-row[data-hidden] .entity-color { background: transparent; box-shadow: inset 0 0 0 1px var(--entity-color); }
    .entity-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* Name and distance share a line when they fit; otherwise the distance wraps under the name. */
    .entity-text { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 6px; min-width: 0; }
    .entity-text .entity-name { flex: 1 0 auto; max-width: 100%; }
    .entity-distance { flex: 0 0 auto; color: var(--secondary-text-color); white-space: nowrap;
      font-size: var(--ha-font-size-xs, 12px); font-variant-numeric: tabular-nums; }
    .entity-distance:empty { display: none; }
    .trails { white-space: nowrap; }
    @media (max-width: 620px) {
      .toolbar { gap: 5px 9px; }
      .title { flex-basis: 100%; }
      .actions { margin-inline-start: 0; }
      .controls { gap: 4px; }
      /* The date range gets a row of its own, so its field (full width under 460 px in
         Home Assistant's picker) is wide enough to keep the range on one line. */
      #dates { flex: 1 1 100%; }
      /* Slightly smaller icon buttons keep every action on one row on a phone. */
      .actions ha-icon-button { --ha-icon-button-size: 40px; --mdc-icon-button-size: 40px; }
    }
    @media (max-height: 360px) {
      :host([panel]) .controls { min-height: 0; overflow: auto; overscroll-behavior: contain; }
    }
  </style>
  <ha-card>
    <div class="map-area">
      <div class="message" role="status" hidden></div>
    </div>
    <div class="controls">
      <div class="toolbar">
        <h2 class="title" hidden></h2>
        <ha-date-range-picker id="dates" popover-placement="top-start" hidden></ha-date-range-picker>
        <div class="field" id="date-field"><span id="date-label"></span><ha-input id="date" appearance="outlined" type="date"></ha-input></div>
        <div class="field"><span id="time-label"></span><ha-input id="time" appearance="outlined" type="time" step="1"></ha-input></div>
        <div class="playback-controls">
          <ha-button id="play" appearance="accent" size="s"><ha-icon slot="start"></ha-icon><span></span></ha-button>
          <ha-dropdown id="speed" placement="bottom-start">
            <ha-button id="speed-button" slot="trigger" variant="neutral" appearance="outlined" size="s">
              <span></span><ha-icon slot="end" icon="mdi:chevron-down"></ha-icon>
            </ha-button>
            ${speeds.map((speed) => `<ha-dropdown-item value="${speed}">${speed}×</ha-dropdown-item>`).join("")}
          </ha-dropdown>
        </div>
        <ha-switch class="trails" id="trails"></ha-switch>
        <div class="actions">
          <ha-icon-button id="reset-range"><ha-icon icon="mdi:restore"></ha-icon></ha-icon-button>
          <ha-icon-button id="refresh"><ha-icon icon="mdi:refresh"></ha-icon></ha-icon-button>
          <ha-icon-button id="fit"><ha-icon icon="mdi:image-filter-center-focus"></ha-icon></ha-icon-button>
          <ha-icon-button id="save-map" aria-haspopup="dialog" disabled><ha-icon icon="mdi:camera-outline"></ha-icon></ha-icon-button>
          <ha-icon-button id="export-trigger" aria-haspopup="dialog" disabled><ha-icon icon="mdi:download-outline"></ha-icon></ha-icon-button>
          <ha-icon-button id="manage-entities" aria-haspopup="dialog" hidden><ha-icon icon="mdi:cog-outline"></ha-icon></ha-icon-button>
        </div>
      </div>
      <div id="export-status" role="status"></div>
      <div id="timeline-area" class="history-timeline">
        <div id="timeline-plot" class="timeline-plot" style="--playhead: 0%">
          <div id="movement" class="movement" role="group"></div>
          <div class="trim-row">
            <div id="trim" class="trim" style="--clip-start: 0%; --clip-end: 100%">
              <div class="selection"></div>
              <button id="range-start" class="trim-control trim-handle" type="button" role="slider" data-handle="start"></button>
              <button id="range-end" class="trim-control trim-handle" type="button" role="slider" data-handle="end"></button>
            </div>
          </div>
          <div class="timeline-reference">
            <div id="tick-grid" class="tick-grid" aria-hidden="true"></div>
            <button id="timeline" class="playhead-guide" type="button" role="slider" data-handle="cursor" disabled></button>
          </div>
        </div>
        <div class="scale-row">
          <div class="scale"><span id="start"></span><output for="timeline"></output><span id="end"></span></div>
        </div>
      </div>
    </div>
  </ha-card>
  <dialog id="save-map-dialog" aria-labelledby="save-map-title">
    <h2 id="save-map-title"></h2>
    <form method="dialog" id="save-map-form">
      <label><input id="map-hide-names" type="checkbox"><span id="map-names-label"></span></label>
      <label><input id="map-hide-avatars" type="checkbox"><span id="map-avatars-label"></span></label>
      <label><input id="map-hide-distance" type="checkbox"><span id="map-distance-label"></span></label>
      <div class="dialog-actions">
        <button id="save-map-cancel" type="button"></button>
        <button id="save-map-confirm" type="submit"></button>
      </div>
    </form>
  </dialog>
  <dialog id="export-dialog" aria-labelledby="export-title">
    <h2 id="export-title"></h2>
    <form method="dialog" id="export-form">
      <label><span id="track-format-label"></span>
        <select id="track-format"><option value="csv">CSV</option><option value="kml">Google Earth (KML)</option><option value="gpx">GPX</option></select>
      </label>
      <label><input id="track-hide-names" type="checkbox"><span id="track-names-label"></span></label>
      <div class="dialog-actions">
        <button id="export-cancel" type="button"></button>
        <button id="export-confirm" type="submit"></button>
      </div>
    </form>
  </dialog>`;

export function createClock(zone, locale) {
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const display = new Intl.DateTimeFormat(locale, {
    timeZone: zone, hour: "numeric", minute: "2-digit", second: "2-digit",
  });
  const tick = new Intl.DateTimeFormat(locale, {
    timeZone: zone, hour: "numeric", minute: "2-digit",
  });
  // Used when the window spans more than a day, so times say which day they are on.
  const displayDay = new Intl.DateTimeFormat(locale, {
    timeZone: zone, weekday: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
  const tickDay = new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: "short", day: "numeric" });
  const tickDate = new Intl.DateTimeFormat(locale, { timeZone: zone, month: "short", day: "numeric" });
  const utcDate = (key) => Date.parse(`${key}T00:00:00Z`) / 1000;
  const dateAt = (second) => date.format(second * 1000);
  const timeAt = (second) => time.format(second * 1000);
  // Find the local day boundary on the UTC timeline, including 23- and 25-hour days.
  function midnight(key) {
    let low = utcDate(key) - 36 * 3600;
    let high = utcDate(key) + 36 * 3600;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (dateAt(mid) < key) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  return {
    dateAt, timeAt, display, tick, displayDay, tickDay, tickDate,
    // The whole local day for a YYYY-MM-DD key, as [start, end) seconds.
    day(key) {
      const nextKey = new Date((utcDate(key) + 86400) * 1000).toISOString().slice(0, 10);
      return { start: midnight(key), end: midnight(nextKey) };
    },
    window({ start, end }) {
      return { start, end, last: Math.max(start, end - 1) };
    },
    atTime(key, value, { start, end }, cursor) {
      if (!value) return undefined;
      const target = value.length === 5 ? `${value}:00` : value;
      const wanted = Date.parse(`${key}T${target}Z`) / 1000;
      // Try offsets on both sides of a daylight-saving transition. For a repeated
      // wall time, keep the occurrence closest to the current timeline position.
      const offsets = new Set([start, end - 1].map((second) =>
        Date.parse(`${dateAt(second)}T${timeAt(second)}Z`) / 1000 - second));
      return [...offsets].map((offset) => wanted - offset)
        .filter((second) => second >= start && second < end && timeAt(second) === target)
        .sort((a, b) => Math.abs(a - cursor) - Math.abs(b - cursor))[0];
    },
  };
}

export function countThrough(samples, second, inclusive = true) {
  let low = 0;
  let high = samples.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const time = Math.floor(samples[mid].second);
    if (time < second || (inclusive && time === second)) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function filenameTime(clock, second) {
  const local = `${clock.dateAt(second)}T${clock.timeAt(second)}`;
  const offset = (Date.parse(`${local}Z`) / 1000 - second) / 60;
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0");
  const minutes = String(Math.abs(offset) % 60).padStart(2, "0");
  return `${local.replaceAll(":", "-")}${offset < 0 ? "-" : "+"}${hours}${minutes}`;
}

const TRACK_FILE_TYPES = {
  csv: "text/csv;charset=utf-8",
  kml: "application/vnd.google-earth.kml+xml",
  gpx: "application/gpx+xml",
};

export function trackFile(samples, format) {
  if (format === "csv") {
    const rows = samples.map(({ timestamp, point }) => [timestamp.toISOString(), ...point].join(","));
    return ["timestamp_utc,latitude,longitude", ...rows, ""].join("\r\n");
  }

  if (format === "gpx") {
    // GPX coordinates use XML Schema decimals, which disallow exponent notation.
    const decimal = new Intl.NumberFormat("en-US", { useGrouping: false, maximumSignificantDigits: 21 });
    const points = samples.map(({ timestamp, point: [lat, lon] }) => {
      // GPX excludes +180. -180 represents the same meridian.
      return `<trkpt lat="${decimal.format(lat)}" lon="${decimal.format(lon === 180 ? -180 : lon)}"><time>${timestamp.toISOString()}</time></trkpt>`;
    });
    const track = points.length ? ["<trk>", "<trkseg>", ...points, "</trkseg>", "</trk>"] : [];
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1" creator="Location History Card">',
      ...track, "</gpx>", "",
    ].join("\n");
  }

  const times = samples.map(({ timestamp }) => `<when>${timestamp.toISOString()}</when>`);
  // gx:coord uses a third value. Clamp to ground without exporting recorded elevation.
  const coordinates = samples.map(({ point: [lat, lon] }) => `<gx:coord>${lon} ${lat} 0</gx:coord>`);
  const track = samples.length ? [
    "<Placemark>", "<gx:Track>", "<altitudeMode>clampToGround</altitudeMode>",
    ...times, ...coordinates, "</gx:Track>", "</Placemark>",
  ] : [];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">',
    "<Document>", ...track, "</Document>", "</kml>", "",
  ].join("\n");
}

export function storedZip(files) {
  // Store each payload as-is. A single archive also avoids browsers blocking
  // multiple automatic downloads after the first entity file.
  const encoder = new TextEncoder();
  const records = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
    for (let bit = 0; bit < 8; bit++) byte = (byte >>> 1) ^ (byte & 1 ? 0xedb88320 : 0);
    return byte;
  });
  for (const { name, contents } of files) {
    const filename = encoder.encode(name);
    const data = encoder.encode(contents);
    let crc = 0xffffffff;
    for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
    crc ^= 0xffffffff;

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true); // DOS date for 1980-01-01
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, filename.length, true);
    records.push(local.buffer, filename, data);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(local.buffer, 4, 26));
    central.setUint32(42, offset, true);
    directory.push(central.buffer, filename);
    offset += 30 + filename.length + data.length;
    directorySize += 46 + filename.length;
  }
  if (files.length >= 0xffff || offset + directorySize >= 0xffffffff) throw new RangeError("ZIP is too large");
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...records, ...directory, end.buffer], { type: "application/zip" });
}

function downloadFile(name, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function trailSections(trail, first, elapsed, end) {
  if (trail.length < 2) return [];
  if (first === end) return [{ points: trail, faded: true }];

  const sections = [];
  if (first > 0) {
    // Share the first reached in-range sample to keep the boundary segment connected.
    sections.push({ points: trail.slice(0, first + (elapsed > first ? 1 : 0)), faded: true });
  }
  if (end < trail.length) {
    sections.push({ points: trail.slice(end - 1), faded: true });
  }
  if (elapsed - first > 1 || (elapsed > first && sections.length)) {
    sections.push({ points: trail.slice(first, elapsed), faded: false });
  }
  return sections;
}

export const entityId = (entry) => typeof entry === "string" ? entry : entry?.entity;
export const isPerson = (id) => typeof id === "string" && /^person\.[a-z0-9_]+$/.test(id);
export const isTracker = (id) => typeof id === "string" && id.startsWith("device_tracker.");
export const friendlyName = (attributes) => typeof attributes?.friendly_name === "string" ? attributes.friendly_name.trim() : "";
export const entityName = (states, id, recordedName) => friendlyName(states?.[id]?.attributes) || recordedName || id;

export function groupMarkersBy(markers, field) {
  const groups = new Map();
  for (const marker of markers) {
    const key = marker[field];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(marker);
  }
  return groups;
}

export function nameInitials(name) {
  const normalized = name.normalize();
  const characters = nameSegmenter
    ? Array.from(nameSegmenter.segment(normalized), ({ segment }) => segment)
    : normalized.match(/\P{Mark}\p{Mark}*|\p{Mark}+/gu) ?? [];
  const initials = [];
  let atStart = true;
  for (let index = 0; index < characters.length; index++) {
    let character = characters[index];
    // Some segmenters return marks such as Burmese visarga as separate segments.
    while (/^\p{Mark}/u.test(characters[index + 1] ?? "")) {
      character += characters[++index];
    }
    if (/^\s/u.test(character)) {
      atStart = true;
      continue;
    }
    const individualPart = unspacedNameCharacter.test(character);
    if (atStart || individualPart) initials.push(character.toUpperCase());
    atStart = individualPart;
  }
  return initials;
}

export function markerLabels(markers) {
  const textMarkers = markers.filter(({ picture }) => !picture).map(({ id, name }) => {
    const objectId = id.split(".")[1];
    const label = name === id ? objectId.replaceAll("_", " ").trim() || objectId : name;
    const givenName = name === id ? label : label.replace(/\s+\S+$/u, "");
    const initials = nameInitials(label);
    return { id, label, givenName, first: initials[0], initials: initials.join("") };
  });
  if (markers.length === 1) return new Map(textMarkers.map(({ id, label }) => [id, label]));

  const labels = new Map();
  for (const [first, group] of groupMarkersBy(textMarkers, "first")) {
    if (group.length === 1) {
      labels.set(group[0].id, first);
      continue;
    }
    const byCharacter = group.filter(({ label }) => unspacedNameCharacter.test(label));
    for (const [initials, matches] of groupMarkersBy(byCharacter, "initials")) {
      for (const { id, label } of matches) labels.set(id, matches.length === 1 ? initials : label);
    }
    const byWord = group.filter(({ label }) => !unspacedNameCharacter.test(label));
    for (const [givenName, matches] of groupMarkersBy(byWord, "givenName")) {
      for (const { id, label } of matches) labels.set(id, matches.length === 1 ? givenName : label);
    }
  }
  return labels;
}

export function hasCoordinates(attributes) {
  const { latitude, longitude } = attributes ?? {};
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}

export function hasLinkedGpsTracker(person, states) {
  const linked = person?.attributes.device_trackers;
  return Array.isArray(linked) && linked.some((id) => {
    if (!isTracker(id)) return false;
    const attributes = states[id]?.attributes;
    return attributes?.source_type === "gps" || hasCoordinates(attributes);
  });
}

export function observedPeople(config, states) {
  const excluded = new Set(config.excluded_people ?? []);
  const people = [
    ...Object.keys(states ?? {}).filter(isPerson),
    ...(config.entities ?? []).map(entityId).filter(isPerson),
  ];
  return [...new Set(people)].filter((id) => !excluded.has(id)).sort();
}

function composedParent(node) {
  return node.assignedSlot ?? node.parentElement ?? node.getRootNode().host;
}

function editableCardPath(card) {
  const wrapper = card.parentElement;
  if (wrapper?.localName !== "hui-card") return undefined;
  let node = wrapper;
  while (node && node.localName !== "hui-view") {
    node = composedParent(node);
  }
  const lovelace = node?.lovelace;
  const index = node?.index;
  const view = lovelace?.config?.views?.[index];
  if (lovelace?.mode !== "storage" || !view || view.strategy || lovelace.rawConfig?.strategy) return undefined;

  // Resolve the wrapper by config identity, so identical-looking cards can be edited independently.
  const base = ["views", index];
  const directIndex = view.cards?.indexOf(wrapper.config) ?? -1;
  if (directIndex >= 0) return [...base, "cards", directIndex];
  for (const [sectionIndex, section] of (view.sections ?? []).entries()) {
    const cardIndex = section.cards?.indexOf(wrapper.config) ?? -1;
    if (cardIndex >= 0) return [...base, "sections", sectionIndex, "cards", cardIndex];
  }
  return undefined;
}

function fitPanelToViewport(card) {
  let view = composedParent(card);
  while (view && view.localName !== "hui-view-container") view = composedParent(view);
  if (!view || view.getRootNode().host?.hasAttribute("embedded")) return undefined;
  panelSizing.get(view)?.();

  const doc = card.ownerDocument;
  const win = doc.defaultView;
  const root = doc.documentElement;
  const viewport = win.visualViewport;
  const save = (element, name) => {
    const value = element.style.getPropertyValue(name);
    const priority = element.style.getPropertyPriority(name);
    return () => element.style.setProperty(name, value, priority);
  };
  const restoreView = ["min-block-size", "block-size", "max-inline-size"].map((name) => save(view, name));
  const restoreRoot = save(root, "max-block-size");
  let cappedRoot = false;
  let frame;
  const refresh = () => {
    if (frame !== undefined) return;
    frame = win.requestAnimationFrame(() => {
      frame = undefined;
      const bounds = view.getBoundingClientRect();
      if (!bounds.width) return;
      const zoom = view.currentCSSZoom || bounds.width / view.offsetWidth || 1;
      const { clientWidth, clientHeight } = root;
      // The visual viewport accounts for the mobile browser chrome without
      // resizing the dashboard into the magnified area during a pinch zoom.
      const useVisual = viewport?.scale === 1;
      const width = useVisual ? Math.min(clientWidth, viewport.width) : clientWidth;
      const height = useVisual ? Math.min(clientHeight, viewport.height) : clientHeight;
      const availableWidth = Math.max(0, Math.floor((width - bounds.left - win.scrollX) / zoom));
      const availableHeight = Math.max(0, Math.floor((height - bounds.top - win.scrollY) / zoom));
      if (!availableWidth || !availableHeight) return;
      // CSS zoom can enlarge HA's percentage-sized app shell as well as the view.
      const rootZoom = root.currentCSSZoom || Number.parseFloat(win.getComputedStyle(root).zoom) || 1;
      if (rootZoom > 1) {
        root.style.setProperty("max-block-size", `${Math.floor(height / rootZoom)}px`);
        cappedRoot = true;
      } else if (cappedRoot) {
        restoreRoot();
        cappedRoot = false;
      }
      view.style.setProperty("min-block-size", "0px");
      view.style.setProperty("block-size", `${availableHeight}px`);
      view.style.setProperty("max-inline-size", `min(100%, ${availableWidth}px)`);
    });
  };
  const observer = new ResizeObserver(refresh);
  observer.observe(view);
  observer.observe(root);
  win.addEventListener("resize", refresh);
  viewport?.addEventListener("resize", refresh);
  refresh();
  const stop = () => {
    if (panelSizing.get(view) !== stop) return;
    panelSizing.delete(view);
    if (frame !== undefined) win.cancelAnimationFrame(frame);
    observer.disconnect();
    win.removeEventListener("resize", refresh);
    viewport?.removeEventListener("resize", refresh);
    for (const restore of restoreView) restore();
    if (cappedRoot) restoreRoot();
  };
  panelSizing.set(view, stop);
  return stop;
}

const unavailableAppleFindArchives = new WeakSet();

export async function loadHistoryBatches(start, end, span, fetchRows, onProgress, isCurrent) {
  const result = Object.create(null);
  for (let from = start; from < end;) {
    if (!isCurrent()) throw new DOMException("History request was superseded", "AbortError");
    const to = Math.min(from + span, end);
    const batch = await fetchRows(from, to);
    if (!isCurrent()) throw new DOMException("History request was superseded", "AbortError");
    for (const [id, rows] of Object.entries(batch)) {
      const combined = result[id] ??= [];
      for (const row of rows) combined.push(row);
    }
    onProgress?.((to - start) / (end - start));
    from = to;
  }
  return result;
}

async function loadLocationRows(hass, entityIds, start, end, {
  calendar = false, onProgress, isCurrent,
}) {
  const iso = (second) => new Date(second * 1000).toISOString();
  const connection = hass.connection ?? hass;
  const archiveTrackers = new Map();
  if (hass.config?.components?.includes("apple_find") && !unavailableAppleFindArchives.has(connection)) {
    for (const id of entityIds) {
      const links = hass.states[id]?.attributes.device_trackers;
      const tracker = isTracker(id) ? id : Array.isArray(links) && links.length === 1 ? links[0] : undefined;
      if (isTracker(tracker)) archiveTrackers.set(id, tracker);
    }
  }
  // Foreground loads target four batches, with at least twelve hours per request.
  const span = onProgress
    ? Math.min(historyBatchSpan, Math.max(secondsPerDay / 2, Math.ceil((end - start) / 4)))
    : calendar ? historyBatchSpan : Infinity;
  const recorderProgress = archiveTrackers.size ? 0.7 : 0.99;
  let recorded = {};
  let recorderError;
  try {
    recorded = await loadHistoryBatches(start, end, span, async (from, to) => {
      const includeBaseline = !calendar && from === start;
      const batch = await hass.callWS({
        type: "history/history_during_period",
        // Recorder excludes both endpoints. Move the start back to include exact boundary
        // points and put the optional synthetic start state before the visible period.
        start_time: new Date(from * 1000 - 1).toISOString(),
        end_time: iso(to),
        entity_ids: entityIds,
        include_start_time_state: includeBaseline,
        significant_changes_only: false,
        minimal_response: false,
        no_attributes: false,
      });
      if (!includeBaseline) {
        for (const id of Object.keys(batch)) batch[id] = batch[id].filter((row) => (row.lu ?? row.lc) >= from);
      }
      return batch;
    }, onProgress && ((fraction) => onProgress(fraction * recorderProgress)), isCurrent);
  } catch (error) {
    if (!isCurrent()) throw error;
    recorderError = error;
  }

  const gaps = new Map();
  for (const [id, tracker] of archiveTrackers) {
    const first = !calendar && recorded[id]?.find((row) =>
      Number.isFinite(row.lu ?? row.lc) && hasCoordinates(row.a));
    const cutoff = first ? first.lu ?? first.lc : end;
    if (cutoff > start) gaps.set(id, { tracker, cutoff });
  }
  let restored = false;
  let archiveFailed = false;
  if (gaps.size) {
    const trackers = [...new Set([...gaps.values()].map(({ tracker }) => tracker))];
    const cutoff = Math.max(...[...gaps.values()].map((gap) => gap.cutoff));
    try {
      const archive = await loadHistoryBatches(start, cutoff, span, (from, to) => hass.callWS({
        type: "apple_find/location_history",
        start_time: iso(from),
        end_time: iso(to),
        entity_ids: trackers,
      }), onProgress && ((fraction) => onProgress(recorderProgress + fraction * (0.99 - recorderProgress))), isCurrent);
      for (const [id, gap] of gaps) {
        const older = (archive[gap.tracker] ?? []).filter((row) => row.lu < gap.cutoff);
        if (!older.length) continue;
        recorded[id] = [...older, ...(recorded[id] ?? [])];
        restored = true;
      }
    } catch (error) {
      if (!isCurrent()) throw error;
      archiveFailed = !unavailableAppleFindArchives.has(connection) &&
        !["apple_find_archive_unavailable", "unknown_command"].includes(error?.code);
      if (error?.code === "apple_find_archive_unavailable" && !unavailableAppleFindArchives.has(connection)) {
        unavailableAppleFindArchives.add(connection);
        console.warn("[location-history-card] Apple Find SQLite archive unavailable. Using Home Assistant Recorder.");
      }
    }
  }
  if (recorderError && !restored) throw recorderError;
  onProgress?.(0.99);
  return { rows: recorded, complete: !recorderError && !archiveFailed };
}

export function toSamples(rows, start) {
  const locations = [];
  for (const row of rows) {
    const second = row.lu ?? row.lc;
    const { latitude, longitude } = row.a ?? {};
    if (!Number.isFinite(second) || !hasCoordinates(row.a)) continue;
    locations.push({
      second,
      point: [latitude, longitude],
      timestamp: new Date(second * 1000),
      state: row.s,
      attributes: row.a,
    });
  }
  locations.sort((a, b) => a.second - b.second);
  const first = locations.findIndex((sample) => sample.second >= start);
  const day = first === -1 ? [] : locations.slice(first);
  const baseline = first === -1 ? locations.at(-1) : locations[first - 1];
  // Keep the first point and all moves, but skip repeated coordinates in the trail.
  const trail = day.filter(({ point }, index) =>
    index === 0 || point[0] !== day[index - 1].point[0] || point[1] !== day[index - 1].point[1]);
  const name = friendlyName(locations.findLast(({ attributes }) => friendlyName(attributes))?.attributes);
  return { day, baseline, trail, name };
}

export function distanceMeters(a, b) {
  const radians = Math.PI / 180;
  const latitudeDelta = (b[0] - a[0]) * radians;
  const longitudeDelta = (b[1] - a[1]) * radians;
  const arc = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(a[0] * radians) * Math.cos(b[0] * radians) * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(Math.min(1, arc)));
}

export function tripDistance(day, start, end) {
  let meters = 0;
  for (let index = start + 1; index < end; index++) {
    meters += distanceMeters(day[index - 1].point, day[index].point);
  }
  return meters;
}

export const distanceUnits = ["auto", "km", "mi"];

// "km" or "mi": the card's distance_unit, or Home Assistant's length unit for "auto".
export function lengthUnit(unit, hass) {
  if (unit === "km" || unit === "mi") return unit;
  return hass?.config?.unit_system?.length === "mi" ? "mi" : "km";
}

export const distanceFormats = new Map();
export function distanceFormat(language, unit, digits) {
  const key = `${language}|${unit}|${digits}`;
  if (!distanceFormats.has(key)) {
    distanceFormats.set(key, new Intl.NumberFormat(language, { style: "unit", unit, maximumFractionDigits: digits }));
  }
  return distanceFormats.get(key);
}

// Home Assistant zones that have a position: [{ id, name, icon, passive, point, radius }].
export function zonesFrom(states) {
  return Object.values(states ?? {}).filter((state) => state.entity_id.startsWith("zone.") &&
    hasCoordinates(state.attributes)).map((state) => ({
    id: state.entity_id,
    name: friendlyName(state.attributes) || state.entity_id.slice(5),
    icon: state.attributes.icon,
    passive: Boolean(state.attributes.passive),
    point: [state.attributes.latitude, state.attributes.longitude],
    radius: Number(state.attributes.radius) || 0,
  }));
}

// The zone a recorded state names: Home Assistant writes "home" for zone.home and a zone's
// name for the others ("not_home" and anything else is no zone).
export function zoneForState(state, zones) {
  if (typeof state !== "string" || !state || state === "not_home") return undefined;
  if (state === "home") return zones.find(({ id }) => id === "zone.home");
  const name = state.toLowerCase();
  return zones.find((zone) => zone.name.toLowerCase() === name) ??
    zones.find((zone) => zone.id === `zone.${name.replace(/[^a-z0-9]+/g, "_")}`);
}

// Time spent in zones: consecutive samples whose recorded state names the same zone, from the
// first of them until the state changes (or until `end` for the last one). Uses Home Assistant's
// own decision at the time, so a zone moved or renamed later doesn't rewrite the past. Two stays
// in the same zone less than `maxZoneGap` apart (a moment's GPS blip) are one stay, and a stay
// shorter than `minZoneStay` (passing through a zone on the way somewhere) isn't shown.
export const maxZoneGap = 5 * 60;
export const minZoneStay = 60;
export function zoneStays(samples, baseline, zones, end) {
  const stays = [];
  const sequence = baseline ? [baseline, ...samples] : samples;
  let open;
  for (const sample of sequence) {
    const zone = zoneForState(sample.state, zones);
    if (open && open.zone !== zone) {
      open.end = sample.second;
      if (open.end > open.start) stays.push(open);
      open = undefined;
    }
    if (zone && !open) open = { zone, start: sample.second };
  }
  if (open && end > open.start) stays.push({ ...open, end });
  const merged = [];
  for (const stay of stays) {
    const last = merged.at(-1);
    if (last && last.zone === stay.zone && stay.start - last.end <= maxZoneGap) last.end = stay.end;
    else merged.push({ ...stay });
  }
  return merged.filter(({ start, end: stayEnd }) => stayEnd - start >= minZoneStay);
}

// Short distances in metres or feet, longer ones in kilometres or miles.
export function formatDistance(meters, unit, language) {
  if (unit === "mi") {
    const miles = meters / 1609.344;
    return miles < 0.1 ? distanceFormat(language, "foot", 0).format(meters / 0.3048)
      : distanceFormat(language, "mile", 2).format(miles);
  }
  return meters < 1000 ? distanceFormat(language, "meter", 0).format(meters)
    : distanceFormat(language, "kilometer", 2).format(meters / 1000);
}

export function movementIntervals(samples, threshold) {
  const intervals = [];
  let anchor = samples[0];
  let previous = anchor;
  let departure;
  for (let index = 1; index < samples.length; index++) {
    const sample = samples[index];
    const distance = distanceMeters(anchor.point, sample.point);
    const accuracy = [anchor.attributes.gps_accuracy, sample.attributes.gps_accuracy]
      .filter(Number.isFinite);
    const minimum = Math.max(threshold, ...accuracy);
    // Accumulate gradual displacement. Start at the first departure from the
    // anchor, while leaving prolonged gaps between samples unshaded.
    if (sample.second - previous.second > maxMovementGap) departure = sample.second;
    else if (distance < minimum / 2) departure = undefined;
    else departure ??= previous.second;

    if (distance >= minimum) {
      const start = sample.second - departure <= maxMovementGap ? departure : previous.second;
      const latest = intervals.at(-1);
      if (latest && start <= latest.end) latest.end = sample.second;
      else intervals.push({ start, end: sample.second });
      anchor = sample;
      departure = undefined;
    }
    previous = sample;
  }
  return intervals;
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

export function compactFollowBounds(points, longitude) {
  const longitudes = points.map((point) => point[1]).sort((a, b) => a - b);
  const first = longitudes[0];
  const last = longitudes.at(-1);
  if (last - first <= 180) return points;

  // Cut at the largest empty arc so points straddling the date line fit together.
  let west = first;
  let east = last;
  let gap = first + 360 - last;
  for (let index = 1; index < longitudes.length; index++) {
    const difference = longitudes[index] - longitudes[index - 1];
    if (difference <= gap) continue;
    gap = difference;
    west = longitudes[index];
    east = longitudes[index - 1] + 360;
  }
  const shift = 360 * Math.round((longitude - (west + east) / 2) / 360);
  return points.map(([lat, lng]) => [lat, lng + (lng < west ? 360 : 0) + shift]);
}

async function loadNativeMap() {
  if (customElements.get("ha-map")) return;
  await customElements.whenDefined("hui-card");
  const loader = document.createElement("hui-card");
  loader.config = { type: "map", entities: [] };
  loader.load();
  let timeout;
  try {
    await Promise.race([
      customElements.whenDefined("ha-map"),
      new Promise((_, reject) => { timeout = setTimeout(reject, 12000); }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

async function loadDateRangePicker() {
  const picker = "ha-date-range-picker";
  if (customElements.get(picker)) return;

  const defined = customElements.whenDefined(picker);
  let timeout;
  try {
    await Promise.race([
      defined,
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error(`${picker} was not registered`)), 12000);
      }),
      (async () => {
        await Promise.race([customElements.whenDefined("hui-card"), defined]);
        if (!timeout || customElements.get(picker)) return;
        // The energy date selection card imports Home Assistant's date range picker.
        const loader = document.createElement("hui-card");
        if (typeof loader.load !== "function") throw new Error("hui-card.load() is unavailable");
        loader.config = { type: "energy-date-selection" };
        await loader.load();
        await defined;
      })(),
    ]);
  } finally {
    clearTimeout(timeout);
    timeout = undefined;
  }
}

function watchDateRangeCalendar(picker, onMonth) {
  const outer = picker.shadowRoot;
  if (!outer) return undefined;
  let inner;
  let calendar;
  let detachCalendar;
  const observer = new MutationObserver(connectCalendar);
  function connectCalendar() {
    const root = outer.querySelector("date-range-picker")?.shadowRoot;
    if (root !== inner) {
      inner = root;
      observer.disconnect();
      observer.observe(outer, { childList: true, subtree: true });
      if (inner) observer.observe(inner, { childList: true, subtree: true });
    }
    const next = inner?.querySelector("calendar-range");
    if (next === calendar) return;
    detachCalendar?.();
    detachCalendar = undefined;
    calendar = next;
    if (!calendar || !("getDayParts" in calendar)) {
      onMonth();
      return;
    }

    const style = document.createElement("style");
    style.textContent = `
      calendar-range > calendar-month[dir]::part(no-location-history) { color: var(--disabled-text-color, GrayText); }
      calendar-range > calendar-month[dir]::part(no-location-history selected),
      calendar-range > calendar-month[dir]::part(no-location-history range-start),
      calendar-range > calendar-month[dir]::part(no-location-history range-end),
      calendar-range > calendar-month[dir]::part(no-location-history range-inner) {
        color: color-mix(in srgb, var(--text-primary-color) 75%, var(--secondary-text-color));
      }
    `;
    inner.append(style);
    const current = calendar;
    // Cally uses UTC calendar dates, independent of the browser or server zone.
    const onFocus = ({ detail }) => onMonth(current, detail.toISOString().slice(0, 7));
    current.addEventListener("focusday", onFocus);
    detachCalendar = () => {
      current.removeEventListener("focusday", onFocus);
      style.remove();
    };
    onMonth(current, (current.focusedDate || current.value || "").slice(0, 7));
  }
  observer.observe(outer, { childList: true, subtree: true });
  connectCalendar();
  return () => {
    observer.disconnect();
    detachCalendar?.();
  };
}

function styleTrailPoints(engine) {
  const compact = window.matchMedia("(max-width: 620px), (pointer: coarse) and (max-width: 950px)");
  // HA's map component does not expose trail sizing. Adjust only the native
  // trail point layers on this card's engine, using its original paint on wide screens.
  const map = engine?._map;
  const pointLayers = engine?._pathPointLayers;
  if (map?.setPaintProperty && pointLayers) {
    const defaults = new Map();
    let frame;
    const refresh = () => {
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        if (engine._map !== map) return;
        for (const id of defaults.keys()) {
          if (!pointLayers.has(id)) defaults.delete(id);
        }
        for (const id of pointLayers) {
          if (!map.getLayer(id)) continue;
          const paint = {
            radius: map.getPaintProperty(id, "circle-radius"),
            stroke: map.getPaintProperty(id, "circle-stroke-width"),
          };
          if (compact.matches && !defaults.has(id)) defaults.set(id, paint);
          const next = compact.matches ? compactTrailPoint : defaults.get(id);
          if (!next) continue;
          if (paint.radius !== next.radius) map.setPaintProperty(id, "circle-radius", next.radius);
          if (paint.stroke !== next.stroke) map.setPaintProperty(id, "circle-stroke-width", next.stroke);
        }
      });
    };
    map.on("styledata", refresh);
    compact.addEventListener("change", refresh);
    refresh();
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      compact.removeEventListener("change", refresh);
      map.off("styledata", refresh);
    };
  }

  const leaflet = engine?.leafletMap;
  if (!leaflet?.eachLayer) return undefined;
  const defaults = new WeakMap();
  const resize = (layer) => {
    if (!layer.setRadius || !layer.getTooltip?.()) return;
    if (compact.matches && !defaults.has(layer)) {
      defaults.set(layer, { radius: layer.getRadius(), stroke: layer.options.weight });
    }
    const next = compact.matches ? compactTrailPoint : defaults.get(layer);
    if (!next) return;
    if (layer.getRadius() !== next.radius) layer.setRadius(next.radius);
    if (layer.options.weight !== next.stroke) layer.setStyle({ weight: next.stroke });
  };
  const refresh = () => leaflet.eachLayer(resize);
  const layerAdded = ({ layer }) => resize(layer);
  leaflet.on("layeradd", layerAdded);
  compact.addEventListener("change", refresh);
  refresh();
  return () => {
    compact.removeEventListener("change", refresh);
    leaflet.off("layeradd", layerAdded);
  };
}

function readMapFrame(map, capture) {
  const engine = map._engine;
  let vector = engine?._map;
  engine?.leafletMap?.eachLayer((layer) => { vector ??= layer.getMaplibreMap?.(); });
  if (!vector?.getCanvas) return capture();

  // With preserveDrawingBuffer disabled, the canvas must be copied inside
  // MapLibre's render callback, before the browser clears the WebGL buffer.
  return new Promise((resolve, reject) => {
    const onRender = () => {
      clearTimeout(timeout);
      vector.off("render", onRender);
      try { resolve(capture()); }
      catch (error) { reject(error); }
    };
    const timeout = setTimeout(() => {
      vector.off("render", onRender);
      reject(new Error("Map frame unavailable"));
    }, 3000);
    vector.on("render", onRender);
    vector.triggerRepaint();
  });
}

function mapImage(url) {
  const image = new Image();
  if (/^https?:$/.test(new URL(url, document.baseURI).protocol)) image.crossOrigin = "anonymous";
  image.src = url;
  const timeout = setTimeout(() => image.removeAttribute("src"), 8000);
  return image.decode().then(() => image).finally(() => clearTimeout(timeout));
}

function svgImage(element, color) {
  const svg = element.cloneNode(true);
  svg.setAttribute("color", color);
  svg.setAttribute("width", element.clientWidth || element.getBoundingClientRect().width);
  svg.setAttribute("height", element.clientHeight || element.getBoundingClientRect().height);
  svg.removeAttribute("style");
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  return mapImage(url).finally(() => URL.revokeObjectURL(url));
}

function drawMapImage(context, image, width, height, cover) {
  const factor = cover ? Math.max(width / image.naturalWidth, height / image.naturalHeight) : 0;
  const imageWidth = factor ? image.naturalWidth * factor : width;
  const imageHeight = factor ? image.naturalHeight * factor : height;
  context.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
}

function paintMapLegend(context, width, height, fontFamily, entries) {
  if (!entries.length) return;

  const margin = 12;
  const padding = 12;
  const rowHeight = 32;
  const gap = 20;
  const avatarSize = 22;
  const textX = entries.some(({ avatar }) => avatar) ? 53 : 23;
  const rows = Math.max(1, Math.floor((height * 0.7 - padding * 2) / rowHeight));
  const columns = [];
  context.save();
  context.font = `600 14px ${fontFamily}`;
  context.textAlign = "left";
  context.textBaseline = "middle";
  for (let start = 0; start < entries.length; start += rows) {
    const items = entries.slice(start, start + rows);
    const textWidth = Math.max(...items.map(({ label }) => context.measureText(label).width));
    columns.push({ items, width: textX + Math.ceil(textWidth) });
  }
  const panelWidth = 2 * padding + columns.reduce((sum, column) => sum + column.width, 0) +
    (columns.length - 1) * gap;
  const panelHeight = 2 * padding + Math.min(rows, entries.length) * rowHeight;
  const inset = Math.min(margin, width / 8, height / 8);
  const scale = Math.min(1, (width - inset * 2) / panelWidth, (height - inset * 2) / panelHeight);
  context.translate(inset, inset);
  context.scale(scale, scale);
  context.fillStyle = "#000";
  context.beginPath();
  context.roundRect(0, 0, panelWidth, panelHeight, 8);
  context.fill();

  let x = padding;
  for (const { items, width: columnWidth } of columns) {
    items.forEach(({ label, color, avatar }, index) => {
      const center = padding + (index + 0.5) * rowHeight;
      context.fillStyle = color;
      context.beginPath();
      context.arc(x + 6, center, 5.5, 0, Math.PI * 2);
      context.fill();
      if (avatar) {
        context.save();
        context.translate(x + 21, center - avatarSize / 2);
        context.beginPath();
        context.arc(avatarSize / 2, avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
        context.clip();
        drawMapImage(context, avatar, avatarSize, avatarSize, true);
        context.restore();
      }
      context.fillStyle = "#fff";
      context.fillText(label, x + textX, center);
    });
    x += columnWidth + gap;
  }
  context.restore();
}

function paintMapViewport(container, notice, legend, { hideNames, hideAvatars }) {
  if (!container) throw new Error("Map viewport unavailable");
  const bounds = container.getBoundingClientRect();
  if (!bounds.width || !bounds.height || getComputedStyle(container).visibility !== "visible") {
    throw new Error("Map viewport unavailable");
  }
  const { width, height, left, top } = bounds;
  const canvas = document.createElement("canvas");
  const scale = Math.min(devicePixelRatio || 1, 4096 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

  const jobs = [];
  const legendById = new Map(legend.map((entry) => [entry.id, entry]));
  const intersects = (rect) => rect.width > 0 && rect.height > 0 &&
    rect.right > left && rect.bottom > top && rect.left < bounds.right && rect.top < bounds.bottom;
  const paint = (rect, opacity, draw) => {
    context.save();
    context.globalAlpha = opacity;
    context.translate(rect.left - left, rect.top - top);
    draw(rect.width, rect.height);
    context.restore();
  };
  const visibleColor = (color) => color && color !== "transparent" && color !== "rgba(0, 0, 0, 0)";
  const queue = (callback) => jobs.push(callback);
  const queueImage = (source, rect, opacity, filter, cover = false, radius = 0) => {
    jobs.push(Promise.resolve(source).then((image) => () => paint(rect, opacity, (w, h) => {
      if (filter !== "none") context.filter = filter;
      if (radius) {
        context.beginPath();
        context.roundRect(0, 0, w, h, radius);
        context.clip();
      }
      drawMapImage(context, image, w, h, cover);
    })));
  };

  const visit = (element, inheritedOpacity = 1, inheritedRadius = 0) => {
    if (element.matches(".leaflet-control-zoom,.maplibregl-ctrl-group:has(> .maplibregl-ctrl-zoom-in)")) return;
    if (hideNames && element.matches(".maplibregl-popup,.leaflet-tooltip,.leaflet-popup,ha-tooltip")) return;
    const style = getComputedStyle(element);
    const opacity = inheritedOpacity * Number(style.opacity);
    if (!opacity || style.display === "none" || style.visibility !== "visible") return;
    const rect = element.getBoundingClientRect();
    const radius = style.borderTopLeftRadius.endsWith("%")
      ? Math.min(rect.width, rect.height) * parseFloat(style.borderTopLeftRadius) / 100
      : parseFloat(style.borderTopLeftRadius) || 0;
    if (intersects(rect)) {
      if (element instanceof HTMLCanvasElement) {
        const copy = document.createElement("canvas");
        copy.width = element.width;
        copy.height = element.height;
        copy.getContext("2d").drawImage(element, 0, 0);
        queueImage(copy, rect, opacity, style.filter);
        return;
      }
      if (element instanceof HTMLImageElement) {
        if (element.complete && element.naturalWidth) {
          const src = element.currentSrc || element.src;
          const remote = new URL(src).origin !== location.origin && /^https?:/.test(src);
          queueImage(remote ? mapImage(src) : element, rect, opacity, style.filter);
        }
        return;
      }
      if (element instanceof SVGSVGElement) {
        queueImage(svgImage(element, style.color), rect, opacity, style.filter);
        return;
      }

      const { backgroundColor, backgroundImage, backgroundSize, filter } = style;
      const sides = ["Top", "Right", "Bottom", "Left"].map((side) => ({
        width: parseFloat(style[`border${side}Width`]),
        color: style[`border${side}Color`],
      }));
      if (visibleColor(backgroundColor) || sides.some(({ width }) => width)) {
        const tilted = element.matches(".tail,.cluster-bubble-tail");
        const boxWidth = element.offsetWidth;
        const boxHeight = element.offsetHeight;
        queue(() => paint(rect, opacity, (w, h) => {
          if (tilted) {
            context.translate(w / 2, h / 2);
            context.rotate(Math.PI / 4);
            context.translate(-boxWidth / 2, -boxHeight / 2);
            w = boxWidth;
            h = boxHeight;
          }
          context.beginPath();
          context.roundRect(0, 0, w, h, radius);
          context.clip();
          context.fillStyle = backgroundColor;
          context.fillRect(0, 0, w, h);
          if (sides.every((side) => side.width === sides[0].width && side.color === sides[0].color)) {
            if (!sides[0].width) return;
            context.strokeStyle = sides[0].color;
            context.lineWidth = sides[0].width * 2;
            context.stroke();
          } else {
            const [t, r, b, l] = sides;
            for (const [side, x, y, sw, sh] of [
              [t, 0, 0, w, t.width], [r, w - r.width, 0, r.width, h],
              [b, 0, h - b.width, w, b.width], [l, 0, 0, l.width, h],
            ]) {
              context.fillStyle = side.color;
              context.fillRect(x, y, sw, sh);
            }
          }
        }));
      }
      const imageUrl = /^url\("(.*)"\)$/.exec(backgroundImage)?.[1];
      if (imageUrl) {
        queueImage(mapImage(imageUrl), rect, opacity, filter, backgroundSize === "cover",
          radius || inheritedRadius);
      } else if (element === container && element.classList.contains("space")) {
        // HA's globe leaves the surrounding sky transparent in the GL canvas.
        const [high, low, glow, haze, fade] = ["high", "low", "glow", "haze", "fade"]
          .map((key) => style.getPropertyValue(`--ha-map-space-${key}`).trim());
        if (high && low && glow && haze && fade) {
          queue(() => paint(rect, opacity, (w, h) => {
            const sky = context.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, high);
            sky.addColorStop(1, low);
            context.fillStyle = sky;
            context.fillRect(0, 0, w, h);
            const atmosphere = context.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
            atmosphere.addColorStop(0.18, glow);
            atmosphere.addColorStop(0.24, haze);
            atmosphere.addColorStop(0.34, fade);
            context.fillStyle = atmosphere;
            context.fillRect(0, 0, w, h);
          }));
        }
      }
    }

    if ((hideNames || hideAvatars) && element.matches('[part~="marker"]')) {
      const marker = element.getRootNode().host;
      if (marker?.matches("ha-entity-marker")) {
        const hasPicture = Boolean(marker.entityPicture || element.querySelector('[part~="picture"]'));
        if (hasPicture ? hideAvatars : hideNames) {
          const entry = legendById.get(marker.entityId);
          if (intersects(rect)) {
            const label = !hideNames && (entry?.name || marker.entityName);
            const { color, fontFamily } = style;
            queue(() => paint(rect, opacity, (w, h) => {
              context.fillStyle = color;
              if (label) {
                context.font = `600 13px ${fontFamily}`;
                context.textAlign = "center";
                context.textBaseline = "middle";
                context.fillText(label, w / 2, h / 2, w * 0.8);
              } else {
                context.fillStyle = entry?.color ?? marker.entityColor ?? color;
                context.beginPath();
                context.arc(w / 2, h / 2, Math.min(w, h) * 0.15, 0, Math.PI * 2);
                context.fill();
              }
            }));
          }
          return;
        }
      }
    }

    const children = [...(element.shadowRoot ?? element).childNodes].flatMap((node) =>
      node instanceof HTMLSlotElement ? node.assignedNodes({ flatten: true }) : [node]);
    // Positioned marker wrappers and cluster tails use z-index for overlap.
    const stack = (node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return 0;
      // The controls' positioned descendants stack above the map pane even
      // though the control container itself has z-index: auto.
      if (node.matches(".leaflet-control-container,.maplibregl-control-container")) return 10000;
      return Number(getComputedStyle(node).zIndex) || 0;
    };
    children.sort((a, b) => stack(a) - stack(b));
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        visit(child, opacity, radius);
      } else if (child.nodeType === Node.TEXT_NODE && child.textContent.trim()) {
        const range = document.createRange();
        range.selectNodeContents(child);
        const { fontStyle, fontWeight, fontSize, fontFamily, color, direction } = style;
        const font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
        const drawText = (value, box) => {
          if (!intersects(box)) return;
          queue(() => paint(box, opacity, (w, h) => {
            context.font = font;
            context.fillStyle = color;
            context.direction = direction;
            context.textAlign = "left";
            context.textBaseline = "alphabetic";
            const { fontBoundingBoxAscent: ascent = h * 0.8, fontBoundingBoxDescent: descent = h * 0.2 } =
              context.measureText(value);
            context.fillText(value, 0, (h + ascent - descent) / 2);
          }));
        };
        const value = child.textContent;
        if (range.getClientRects().length <= 1) {
          drawText(value.trim().replace(/\s+/g, " "), range.getBoundingClientRect());
        } else {
          // A long marker label can wrap. Keep the line breaks from the DOM.
          let start = 0;
          let offset = 0;
          let lineTop;
          const drawLine = (end) => {
            range.setStart(child, start);
            range.setEnd(child, end);
            drawText(value.slice(start, end).trim().replace(/\s+/g, " "), range.getBoundingClientRect());
          };
          for (const character of value) {
            range.setStart(child, offset);
            range.setEnd(child, offset + character.length);
            const box = range.getBoundingClientRect();
            if (lineTop !== undefined && box.height && box.top !== lineTop) {
              drawLine(offset);
              start = offset;
            }
            if (box.height) lineTop = box.top;
            offset += character.length;
          }
          drawLine(offset);
        }
      }
    }
  };

  visit(container);
  if (notice && !notice.hidden) visit(notice);
  const attribution = container.querySelector(".maplibregl-ctrl-attrib-inner, .leaflet-control-attribution");
  if (attribution?.textContent.trim() && !attribution.getBoundingClientRect().width) {
    // Keep the map provider credit when the on-screen attribution is collapsed.
    const credit = attribution.textContent.trim();
    queue(() => {
      context.font = "12px sans-serif";
      const w = Math.min(width, context.measureText(credit).width + 12);
      context.fillStyle = "#fffd";
      context.fillRect(width - w, height - 20, w, 20);
      context.fillStyle = "#222";
      context.fillText(credit, width - w + 6, height - 6, w - 12);
    });
  }
  if (legend.length) {
    const { fontFamily } = getComputedStyle(container);
    jobs.push(Promise.all(legend.map(async ({ name, distance, color, picture }) => {
      // A missing or inaccessible avatar still gets a legend entry.
      let avatar;
      if (picture) {
        try { avatar = await mapImage(picture); } catch { /* Keep the legend entry. */ }
      }
      return { label: distance ? `${name} · ${distance}` : name, color, avatar };
    })).then((entries) => () => paintMapLegend(context, width, height, fontFamily, entries)));
  }
  // Read layout and copy the WebGL buffer synchronously. Image decoding can
  // finish later without reflecting a subsequent pan, zoom or playback frame.
  return Promise.all(jobs).then(async (draws) => {
    for (const draw of draws) draw();
    return new Promise((resolve, reject) => canvas.toBlob((blob) =>
      blob ? resolve(blob) : reject(new Error("PNG encoding failed")), "image/png"));
  });
}

function watchMapView(element, isFollowingMarkers, onManualMove) {
  const engine = element._engine;
  const leaflet = engine?.leafletMap;
  const map = engine?._map ?? leaflet;
  if (!map) return undefined;

  const onMove = ({ originalEvent }) => {
    if (originalEvent || leaflet?.touchZoom?._zooming ||
        (!isFollowingMarkers() && !element._isProgrammaticFit && !engine._resizing)) onManualMove();
  };
  map.on("dragstart", onManualMove);
  map.on("boxzoomend", onManualMove);
  map.on("movestart", onMove);
  map.on("zoomstart", onMove);

  // Leaflet 1.x drops the source event from camera changes. Capture its
  // inputs too, so an ongoing animated fit cannot mask a manual zoom or pan.
  const handlers = new AbortController();
  if (leaflet) {
    const container = leaflet.getContainer();
    const options = { capture: true, passive: true, signal: handlers.signal };
    container.addEventListener("wheel", onManualMove, options);
    container.addEventListener("dblclick", onManualMove, options);
    container.addEventListener("keydown", (event) => {
      if (event.target === container && !event.altKey && !event.ctrlKey && !event.metaKey &&
          ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "+", "=", "-"].includes(event.key)) {
        onManualMove();
      }
    }, options);
    container.addEventListener("click", (event) => {
      if (event.target.closest(".leaflet-control-zoom a:not(.leaflet-disabled)")) onManualMove();
    }, options);
  }
  return () => {
    handlers.abort();
    map.off("dragstart", onManualMove);
    map.off("boxzoomend", onManualMove);
    map.off("movestart", onMove);
    map.off("zoomstart", onMove);
  };
}

class LocationHistoryCard extends HTMLElement {
  #hass;
  #config;
  #nodes;
  #clock;
  #zone;
  #period;
  #window;
  // zoom_to_playback: the part of #window the timeline shows after a handle is let go.
  #view;
  #cursor;
  #range;
  #playbackBounds;
  #latestPosition;
  #drag;
  #history = new Map();
  #entities = [];
  #defaultVisibility = new Set();
  #visibilityOverrides = new Map();
  #visibilityKey;
  #markerStates = {};
  #provideStates;
  #map;
  #cameraFollow;
  #movingMapForPlayback = false;
  #stopTrailStyling;
  #stopWatchingMap;
  #mapViewAdjusted = false;
  #frame;
  #distances = new Map();
  #zoneKey;
  #request = 0;
  #historyRefresh;
  #loadingProgress = 0;
  #stopWatchingCalendar;
  #calendarPage;
  #calendarRequest = 0;
  #calendarTimer;
  #liveEnd;
  #status = "";
  #mapError = false;
  #savingMap = false;
  #animation;
  #playbackSpeed = 1;
  #lastTick;
  #language;
  #text = copy.en;
  #layout;
  #preview = false;
  #stopPanelSizing;
  #tickResize = new ResizeObserver(() => this.#renderTicks());
  #linesHooked;
  #lineOpacity = new WeakMap();

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(template.content.cloneNode(true));
    this.#nodes = Object.fromEntries([...root.querySelectorAll("[id]")].map((el) => [el.id, el]));
    for (const key of ["title", "message", "output", "map-area"]) {
      this.#nodes[key] = root.querySelector(`.${key}`) ?? root.querySelector(key);
    }

    // On the native map only, provide historical entity states in Lit's context.
    root.addEventListener("context-request", (event) => {
      if (event.context !== "states" || event.composedPath()[0] !== this.#map) return;
      event.stopPropagation();
      const callback = event.callback;
      const publish = (states) => callback(states, dispose);
      const dispose = () => { if (this.#provideStates === publish) this.#provideStates = undefined; };
      if (event.subscribe) this.#provideStates = publish;
      publish(this.#markerStates);
    });

    const { date, dates, time, play, speed, trails, fit, refresh } = this.#nodes;
    const timelineArea = this.#nodes["timeline-area"];
    date.addEventListener("focusin", () => {
      if (this.#clock) date.max = this.#clock.dateAt(this.#now());
    });
    date.addEventListener("change", () => {
      const today = this.#clock.dateAt(this.#now());
      if (!date.value || date.value > today) { date.value = this.#clock.dateAt(this.#period.start); return; }
      this.#period = this.#clock.day(date.value);
      this.#loadHistory();
    });
    // Home Assistant's date range picker (presets, previous / next): any span of whole days.
    dates.extendedPresets = true;
    dates.timePicker = false;
    // Keep the picker calendar, labels and presets in the same zone as the timeline.
    root.addEventListener("context-request", (event) => {
      if (event.context !== "hassInternationalization" || !event.composedPath().includes(dates)) return;
      event.stopPropagation();
      this.dispatchEvent(new event.constructor(
        event.context, event.contextTarget,
        (i18n, unsubscribe) => event.callback(
          { ...i18n, locale: { ...i18n.locale, time_zone: "server" } }, unsubscribe,
        ),
        event.subscribe,
      ));
    });
    dates.addEventListener("value-changed", (event) => {
      const { startDate, endDate } = event.detail?.value ?? {};
      if (!this.#clock || !(startDate instanceof Date) || !(endDate instanceof Date) ||
        !Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime())) return;
      const startKey = this.#clock.dateAt(startDate.getTime() / 1000);
      const endKey = this.#clock.dateAt(endDate.getTime() / 1000);
      if (endKey < startKey || startKey > this.#clock.dateAt(this.#now())) {
        this.#syncDateRangePicker();
        return;
      }
      this.#period = { start: this.#clock.day(startKey).start, end: this.#clock.day(endKey).end };
      this.#loadHistory();
    });
    time.addEventListener("change", () => {
      if (!this.#window) return;
      const day = this.#clock.dateAt(this.#cursor);
      const second = this.#clock.atTime(day, time.value, this.#clock.day(day), this.#cursor);
      if (second === undefined) {
        time.invalid = true;
        time.value = this.#clock.timeAt(Math.floor(this.#cursor));
        return;
      }
      this.#seek(second);
    });
    time.addEventListener("input", () => { time.invalid = false; });
    time.addEventListener("focusin", () => this.#pause());
    speed.addEventListener("wa-select", (event) => {
      const selected = Number(event.detail.item.value);
      if (!speeds.includes(selected)) return;
      this.#playbackSpeed = selected;
      this.#updateSpeed();
    });
    timelineArea.addEventListener("pointerdown", this.#startDrag);
    timelineArea.addEventListener("pointermove", this.#moveDrag);
    timelineArea.addEventListener("pointerup", this.#moveDrag);
    timelineArea.addEventListener("lostpointercapture", () => {
      const kind = this.#drag?.kind;
      this.#drag = undefined;
      // zoom_to_playback: letting go of a handle zooms the timeline and map into the playback range.
      if (this.#config?.zoomToPlayback && (kind === "start" || kind === "end") && this.#range.end > this.#range.start) {
        this.#setView({ start: this.#range.start, last: this.#range.end });
      }
    });
    timelineArea.addEventListener("keydown", this.#handleTimelineKey);
    this.#nodes.timeline.addEventListener("blur", (event) => {
      event.currentTarget.removeAttribute("data-pointer-focus");
    });
    this.#nodes["reset-range"].addEventListener("click", () => {
      this.#pause();
      this.#range = { ...this.#defaultRange() };
      if (this.#view) this.#setView(undefined);
      else this.#renderFrame();
    });
    play.addEventListener("click", () => this.#animation === undefined ? this.#start() : this.#pause());
    trails.addEventListener("change", () => this.#applyLines());
    fit.addEventListener("click", () => {
      this.#mapViewAdjusted = true;
      this.#fit(false);
    });
    const saveDialog = this.#nodes["save-map-dialog"];
    const exportDialog = this.#nodes["export-dialog"];
    this.#nodes["save-map"].addEventListener("click", () => {
      if (!this.#nodes["save-map"].disabled && !saveDialog.open) saveDialog.showModal();
    });
    this.#nodes["export-trigger"].addEventListener("click", () => {
      if (!this.#nodes["export-trigger"].disabled && !exportDialog.open) exportDialog.showModal();
    });
    this.#nodes["save-map-cancel"].addEventListener("click", () => saveDialog.close());
    this.#nodes["export-cancel"].addEventListener("click", () => exportDialog.close());
    this.#nodes["save-map-form"].addEventListener("submit", (event) => {
      event.preventDefault();
      saveDialog.close();
      this.#saveMap({
        hideNames: this.#nodes["map-hide-names"].checked,
        hideAvatars: this.#nodes["map-hide-avatars"].checked,
        hideDistance: this.#nodes["map-hide-distance"].checked,
      });
    });
    this.#nodes["export-form"].addEventListener("submit", (event) => {
      event.preventDefault();
      exportDialog.close();
      this.#exportTracks(this.#nodes["track-format"].value, this.#nodes["track-hide-names"].checked);
    });
    refresh.addEventListener("click", () => {
      this.#attachMap();
      this.#loadHistory({ keepTime: true });
    });
    this.#nodes["manage-entities"].addEventListener("click", () => {
      if (!this.#hass?.user?.is_admin || this.#preview) return;
      const path = editableCardPath(this);
      if (path) {
        this.dispatchEvent(new CustomEvent("ll-edit-card", { bubbles: true, composed: true, detail: { path } }));
      }
    });
  }

  static getStubConfig() { return {}; }

  static async getConfigElement() {
    if (!customElements.get("ha-form")) {
      await customElements.get("hui-entities-card")?.getConfigElement();
    }
    return document.createElement(`${tag}-editor`);
  }

  setConfig(config) {
    const entities = config.entities ?? [];
    if (!Array.isArray(entities) || !entities.map(entityId).every((id) =>
      typeof id === "string" && /^(person|device_tracker)\.[a-z0-9_]+$/.test(id))) {
      throw new Error(this.#text.config);
    }
    const excluded = config.excluded_people ?? [];
    if (!Array.isArray(excluded) || !excluded.every(isPerson)) {
      throw new Error(this.#text.excludedPeopleConfig);
    }
    const movementThreshold = config.movement_threshold ?? defaultMovementThreshold;
    if (!Number.isFinite(movementThreshold) || movementThreshold <= 0) {
      throw new Error(this.#text.thresholdError);
    }
    const distanceUnit = config.distance_unit ?? "auto";
    if (!distanceUnits.includes(distanceUnit)) throw new Error(this.#text.distanceUnitError);
    this.#config = {
      ...config, entities: [...new Set(entities.map(entityId))], movementThreshold, distanceUnit,
      showDistance: config.show_distance !== false,
      showZones: config.show_zones !== false,
      zoomToPlayback: config.zoom_to_playback === true,
    };
    this.#distances.clear();
    this.#nodes.trails.checked = config.show_trails !== false;
    this.#updateLabels();
    const { entitiesChanged } = this.#syncEntities();
    if (entitiesChanged) this.#refreshCalendar();
    this.#renderMovement();
    if (this.isConnected && this.#clock) this.#loadHistory({ keepTime: true });
  }

  set hass(hass) {
    const wasConnected = this.#hass?.connected;
    this.#hass = hass;
    const userId = hass.user?.id;
    const visibilityKey = userId ? `${tag}:visibility:${userId}:` : undefined;
    const preferencesChanged = this.#visibilityKey !== visibilityKey;
    if (preferencesChanged) {
      this.#visibilityKey = visibilityKey;
      this.#visibilityOverrides.clear();
      this.#restoreVisibility();
    }
    const language = hass.language || "en";
    const zone = hass.config?.time_zone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const languageChanged = this.#language !== language;
    const zoneChanged = this.#zone !== zone;
    if (languageChanged) {
      this.#language = language;
      this.#text = language.toLowerCase().startsWith("zh") ? copy.zh : copy.en;
      this.#updateLabels();
    }
    if (zoneChanged || languageChanged) {
      this.#clock = createClock(zone, language);
    }
    const { entitiesChanged, defaultsChanged } = this.#syncEntities();
    if (zoneChanged) {
      this.#zone = zone;
      this.#nodes.time.title = zone;
      this.#period = this.#clock.day(this.#clock.dateAt(this.#now()));
      if (this.isConnected) this.#loadHistory();
    } else if (this.isConnected && (entitiesChanged || (wasConnected === false && hass.connected))) {
      this.#loadHistory({ keepTime: true });
    } else if ((defaultsChanged || preferencesChanged) && this.#window && !this.#status && this.#history.size) {
      this.#updatePlaybackBounds();
    }
    if (zoneChanged || entitiesChanged || preferencesChanged || (wasConnected === false && hass.connected)) {
      this.#refreshCalendar();
    }
    if (languageChanged) {
      this.#renderMovement();
      this.#renderTicks();
    }
    const picturesChanged = this.#frame?.some(({ id, marker, picture }) =>
      marker && picture !== this.#markerPicture(id));
    if (languageChanged || defaultsChanged || preferencesChanged || picturesChanged || !this.#frame) {
      this.#renderFrame();
    }
    this.#updateManageButton();
  }

  set layout(value) {
    this.#layout = value;
    this.#updateLayout();
  }

  set preview(value) {
    this.#preview = value;
    this.#updateLayout();
    this.#updateManageButton();
  }

  #updateLayout() {
    const panel = this.#layout === "panel" && !this.#preview;
    this.toggleAttribute("panel", panel);
    if (panel && this.isConnected) this.#stopPanelSizing ??= fitPanelToViewport(this);
    else {
      this.#stopPanelSizing?.();
      this.#stopPanelSizing = undefined;
    }
  }

  getCardSize() { return 8; }
  getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }

  connectedCallback() {
    this.#updateLayout();
    window.addEventListener("storage", this.#onVisibilityStorage);
    window.addEventListener(visibilityEvent, this.#onVisibilityEvent);
    this.#restoreVisibility();
    this.#renderEntities();
    this.#updateManageButton();
    this.#tickResize.observe(this.#nodes["tick-grid"]);
    if (this.#clock && this.#config) this.#loadHistory({ keepTime: true });
    this.#attachPicker();
    this.#attachMap();
  }

  disconnectedCallback() {
    this.#stopPanelSizing?.();
    this.#stopPanelSizing = undefined;
    window.removeEventListener("storage", this.#onVisibilityStorage);
    window.removeEventListener(visibilityEvent, this.#onVisibilityEvent);
    this.#tickResize.disconnect();
    this.#stopWatchingCalendar?.();
    this.#stopWatchingCalendar = undefined;
    this.#calendarPage = undefined;
    this.#refreshCalendar();
    this.#stopTrailStyling?.();
    this.#stopTrailStyling = undefined;
    this.#stopWatchingMap?.();
    this.#stopWatchingMap = undefined;
    this.#mapViewAdjusted = false;
    this.#cancelCameraFollow();
    this.#pause();
    this.#drag = undefined;
    this.#request++;
    clearTimeout(this.#historyRefresh);
  }

  #now() { return Math.floor(Date.now() / 1000); }

  #loadingMessage() {
    const percent = new Intl.NumberFormat(this.#language, { style: "percent" }).format(this.#loadingProgress / 100);
    return this.#text.loading(percent);
  }

  async #attachPicker() {
    try {
      await loadDateRangePicker();
      const picker = this.#nodes.dates;
      await picker.updateComplete;
      if (!this.isConnected) return;
      this.#stopWatchingCalendar ??= watchDateRangeCalendar(picker, (element, month) => {
        month ||= this.#clock?.dateAt(this.#now()).slice(0, 7);
        if (element === this.#calendarPage?.element && month === this.#calendarPage?.month) return;
        this.#calendarPage = element && { element, month };
        this.#refreshCalendar();
      });
      picker.hidden = false;
      this.#nodes["date-field"].hidden = true;
      this.#oneLineDates();
    } catch (error) {
      if (!warnedAboutDateRangePicker) {
        warnedAboutDateRangePicker = true;
        console.warn(`[${tag}] Home Assistant's date range picker could not load. Using the single-day date field.`, error);
      }
    }
  }

  #syncDateRangePicker() {
    this.#nodes.dates.startDate = new Date(this.#period.start * 1000);
    this.#nodes.dates.endDate = new Date(this.#period.end * 1000 - 1);
    this.#oneLineDates();
  }

  // On narrow screens Home Assistant's date range picker puts the end date on a second line.
  // Show both dates on one line; the field still wraps by itself when the line doesn't fit.
  async #oneLineDates() {
    const picker = this.#nodes.dates;
    if (!customElements.get("ha-date-range-picker")) return; // the single-day field is in use
    await picker.updateComplete;
    const field = picker.shadowRoot?.querySelector("ha-textarea");
    if (!field || typeof field.value !== "string") return;
    await field.updateComplete;
    const flat = field.value.replace(/\s*\n\s*/g, " ");
    if (flat !== field.value) field.value = flat;
  }

  #refreshCalendar() {
    clearTimeout(this.#calendarTimer);
    const request = ++this.#calendarRequest;
    const page = this.#calendarPage;
    const clock = this.#clock;
    if (!page || !clock) return;
    const { element, month } = page;
    const first = new Date(`${month}-01T00:00:00Z`);
    if (!Number.isFinite(first.getTime())) return;
    const last = new Date(first);
    first.setUTCDate(1 - 6);
    last.setUTCMonth(last.getUTCMonth() + 1, 7);
    const from = first.toISOString().slice(0, 10);
    const until = last.toISOString().slice(0, 10);
    const now = this.#now();
    const today = clock.dateAt(now);
    const setDayParts = (days) => {
      element.getDayParts = (date) => {
        const key = date.toISOString().slice(0, 10);
        const empty = key > today || (days && key >= from && key < until && !days.has(key));
        return empty ? "no-location-history" : "";
      };
    };
    setDayParts();
    if (from > today || !this.#entities.length || this.#hass.connected === false) return;

    const start = clock.day(from).start;
    const end = Math.min(clock.day(until).start, now + 1);
    const entityIds = this.#entities;
    const hass = this.#hass;
    const isCurrent = () => request === this.#calendarRequest && element.isConnected;
    // Wait briefly for navigation to settle before querying a new month.
    this.#calendarTimer = setTimeout(async () => {
      try {
        const { rows, complete } = await loadLocationRows(hass, entityIds, start, end, { calendar: true, isCurrent });
        if (!isCurrent() || !complete) return;
        const days = new Set();
        for (const entityRows of Object.values(rows)) {
          for (const row of entityRows) {
            const second = row.lu ?? row.lc;
            if (Number.isFinite(second) && hasCoordinates(row.a)) days.add(clock.dateAt(second));
          }
        }
        setDayParts(days);
      } catch {
        // Leave the dates unmarked if history could not be checked.
      }
    }, 120);
  }

  async #attachMap() {
    if (this.#map) return;
    this.#mapError = false;
    try {
      await loadNativeMap();
      if (!this.isConnected || this.#map) return;
      this.#map = document.createElement("ha-map");
      this.#map.zoom = 14;
      this.#map.zoomPosition = "topright";
      this.#map.clusterMarkers = true;
      this.#map.scaleRuler = true;
      this.#map.autoFit = false;
      this.#map.renderPassive = true;
      this.#map.addEventListener("editing-available-changed", () => {
        this.#stopTrailStyling?.();
        this.#stopWatchingMap?.();
        if (!this.isConnected) return;
        this.#stopTrailStyling = styleTrailPoints(this.#map._engine);
        this.#stopWatchingMap = watchMapView(
          this.#map,
          () => this.#movingMapForPlayback || Boolean(this.#cameraFollow),
          () => {
            this.#mapViewAdjusted = true;
            // A pan or zoom during playback ends the marker following under way, without stopping
            // the camera (that would cut the user's own gesture short).
            if (this.#animation !== undefined) this.#dropCameraFollow();
          },
        );
        this.#updateSaveMapButton();
      });
      this.#nodes["map-area"].prepend(this.#map);
      this.#frame = undefined;
      this.#renderFrame();
      this.#fit(true);
    } catch {
      this.#mapError = true;
      this.#renderFrame();
    }
  }

  #atLiveEnd() {
    return this.#range && this.#cursor === this.#range.end && this.#range.end === this.#liveEnd;
  }

  async #loadHistory({ keepTime = false, background = false } = {}) {
    if (!this.#config || !this.#clock || !this.isConnected) return;
    clearTimeout(this.#historyRefresh);
    const request = ++this.#request;
    const now = this.#now();
    const { start, end } = this.#period;
    const isLive = now >= start && now < end;
    const entityIds = this.#entities;
    const startAtLiveEnd = !background && isLive && (!keepTime || !this.#range || this.#atLiveEnd());
    const followLatest = !this.#range || this.#cursor === clamp(
      this.#latestPosition ?? this.#window.last, this.#range.start, this.#range.end,
    );
    if (!background) {
      this.#pause();
      this.#cancelCameraFollow();
      this.#nodes.date.max = this.#clock.dateAt(now);
      this.#nodes.date.value = this.#clock.dateAt(start);
      this.#syncDateRangePicker();
      this.#nodes.time.invalid = false;
      this.#window = this.#clock.window(this.#period);
      // New dates zoom back out; a refresh of the same dates keeps the zoom.
      const view = this.#view;
      if (!keepTime || !this.#range || !view || view.start < this.#window.start || view.last > this.#window.last) {
        this.#view = undefined;
      }
      const { last } = this.#window;
      if (!keepTime || !this.#range) {
        this.#playbackBounds = undefined;
        this.#latestPosition = undefined;
        this.#liveEnd = undefined;
        this.#range = { start, end: last };
        this.#cursor = last;
      } else {
        this.#cursor = clamp(this.#cursor, start, last);
      }
      this.#status = entityIds.length ? "loading" : "";
      this.#loadingProgress = 0;
      this.#history.clear();
      if (!entityIds.length) {
        this.#latestPosition = undefined;
        this.#liveEnd = undefined;
        this.#updatePlaybackBounds();
      }
      this.#frame = undefined;
      this.#renderEntities();
      this.#renderMovement();
      this.#renderTicks();
      this.#renderFrame();
    }
    if (!entityIds.length) return;

    try {
      const { rows: result } = await loadLocationRows(this.#hass, entityIds, start, Math.min(end, now + 1), {
        isCurrent: () => request === this.#request,
        onProgress: background ? undefined : (fraction) => {
          const percent = Math.round(fraction * 100);
          if (this.#loadingProgress === percent) return;
          this.#loadingProgress = percent;
          if (!this.#mapError) this.#nodes.message.textContent = this.#loadingMessage();
        },
      });
      if (request !== this.#request) return;
      const following = background && this.#atLiveEnd();
      const { last } = this.#window;
      this.#history = new Map(entityIds.map((id) => {
        const rows = result[id] ?? [];
        const signature = JSON.stringify(rows);
        const previous = this.#history.get(id);
        if (previous?.signature === signature) return [id, previous];
        const series = toSamples(rows, start);
        const movement = movementIntervals(series.day, this.#config.movementThreshold);
        return [id, { ...series, movement, signature }];
      }));
      this.#latestPosition = undefined;
      for (const { day } of this.#history.values()) {
        if (!day.length) continue;
        const second = Math.floor(day.at(-1).second);
        this.#latestPosition = Math.max(this.#latestPosition ?? second, second);
      }
      this.#updatePlaybackBounds({
        preserveRange: background || (keepTime && isLive && Boolean(this.#playbackBounds)),
        live: isLive || background,
      });
      if (startAtLiveEnd || (following && this.#liveEnd > this.#range.end)) {
        this.#range.end = Math.max(this.#range.start, this.#liveEnd);
        this.#cursor = this.#range.end;
      } else if (!background && (!keepTime || (!isLive && followLatest))) {
        this.#cursor = this.#latestPosition ?? last;
      }
      if (background) this.#nodes.date.max = this.#clock.dateAt(this.#now());
      this.#status = "";
      this.#renderEntities();
      this.#renderMovement();
      this.#renderFrame();
      if (following && this.#atLiveEnd() && !this.#mapViewAdjusted) this.#fit(true, { onlyIfOutside: true });
      if (!background && (!keepTime || !this.#mapViewAdjusted)) this.#fit(true);
    } catch {
      if (request !== this.#request || background) return;
      this.#status = "error";
      this.#renderFrame();
    } finally {
      if (request === this.#request && isLive) {
        this.#historyRefresh = setTimeout(() => {
          this.#loadHistory({ keepTime: true, background: true });
        }, historyRefreshInterval);
      }
    }
  }

  #defaultRange() {
    return this.#playbackBounds ?? { start: this.#window.start, end: this.#window.last };
  }

  #updatePlaybackBounds({ preserveRange = false, live = this.#liveEnd !== undefined } = {}) {
    let movementStart = Infinity;
    let movementEnd = -Infinity;
    let firstPosition = Infinity;
    let lastPosition = -Infinity;
    for (const [id, { day, movement }] of this.#history) {
      if (!this.#visible(id) || !day.length) continue;
      firstPosition = Math.min(firstPosition, day[0].second);
      lastPosition = Math.max(lastPosition, day.at(-1).second);
      if (!movement.length) continue;
      movementStart = Math.min(movementStart, movement[0].start);
      movementEnd = Math.max(movementEnd, movement.at(-1).end);
    }

    const previous = this.#playbackBounds;
    const { start, end } = this.#range;
    const { start: windowStart, last: windowEnd } = this.#window;
    const hasMovement = movementStart <= movementEnd;
    let defaults = { start: windowStart, end: windowEnd };
    if (hasMovement) {
      defaults = { start: Math.floor(movementStart), end: Math.floor(movementEnd) };
    } else if (firstPosition <= lastPosition) {
      defaults = { start: Math.floor(firstPosition), end: Math.floor(lastPosition) };
    }
    if (live && !hasMovement) {
      // Keep a stationary endpoint fixed until the first detected move.
      const fallback = firstPosition <= lastPosition ? defaults.end : windowStart;
      this.#liveEnd = (preserveRange ? this.#liveEnd : undefined) ?? fallback;
      defaults = { start: Math.min(defaults.start, this.#liveEnd), end: this.#liveEnd };
    } else {
      this.#liveEnd = live ? defaults.end : undefined;
    }
    this.#playbackBounds = defaults;
    if (preserveRange) return;
    // Keep manually chosen endpoints across reloads and visibility changes.
    const manualStart = previous && start !== previous.start;
    const manualEnd = previous && end !== previous.end;
    const nextStart = manualStart ? clamp(start, windowStart, windowEnd) : defaults.start;
    const nextEnd = manualEnd ? clamp(end, windowStart, windowEnd) : defaults.end;
    this.#range = {
      start: manualEnd ? Math.min(nextStart, nextEnd) : nextStart,
      end: manualEnd ? nextEnd : Math.max(nextStart, nextEnd),
    };
    if (start !== this.#range.start || end !== this.#range.end) this.#pause();
  }

  #updateLabels() {
    const text = this.#text;
    const title = String(this.#config?.title ?? "").trim();
    this.#nodes.title.textContent = title;
    this.#nodes.title.hidden = !title;
    this.#nodes["date-label"].textContent = text.date;
    this.#nodes["time-label"].textContent = text.time;
    this.#nodes.date.accessibleLabel = text.date;
    this.#nodes.time.accessibleLabel = text.time;
    this.#nodes.time.validationMessage = text.invalidTime;
    this.#nodes.trails.textContent = text.trails;
    this.#nodes.timeline.setAttribute("aria-label", text.timeline);
    this.#nodes["range-start"].setAttribute("aria-label", text.rangeStart);
    this.#nodes["range-end"].setAttribute("aria-label", text.rangeEnd);
    this.#nodes["reset-range"].label = text.resetRange;
    this.#nodes.movement.setAttribute("aria-label", text.movement);
    this.#updateSpeed();
    this.#nodes.fit.label = text.fit;
    this.#nodes.refresh.label = text.refresh;
    this.#nodes["save-map"].label = text.saveMap;
    this.#nodes["export-trigger"].label = text.exportTracks;
    this.#nodes["save-map-title"].textContent = text.saveMap;
    this.#nodes["export-title"].textContent = text.exportTracks;
    this.#nodes["map-names-label"].textContent = text.hideNames;
    this.#nodes["map-avatars-label"].textContent = text.hideAvatars;
    this.#nodes["map-distance-label"].textContent = text.hideDistance;
    this.#nodes["track-names-label"].textContent = text.anonymousFiles;
    this.#nodes["track-format-label"].textContent = text.format;
    this.#nodes["save-map-cancel"].textContent = text.cancel;
    this.#nodes["export-cancel"].textContent = text.cancel;
    this.#nodes["save-map-confirm"].textContent = text.save;
    this.#nodes["export-confirm"].textContent = text.download;
    this.#nodes["manage-entities"].label = text.manage;
    this.#updatePlay();
  }

  #updateSaveMapButton() {
    this.#nodes["save-map"].disabled = this.#savingMap || !this.#window || !this.#map?._engine;
  }

  async #saveMap({ hideNames, hideAvatars, hideDistance }) {
    if (this.#savingMap || !this.#window || !this.#map?._engine) return;
    const status = this.#nodes["export-status"];
    status.textContent = "";
    this.#savingMap = true;
    this.#updateSaveMapButton();
    this.#pause();
    try {
      const name = `location-history-map_${filenameTime(this.#clock, Math.floor(this.#cursor))}.png`;
      const map = this.#map;
      const blob = await readMapFrame(map, () => {
        const unit = lengthUnit(this.#config.distanceUnit, this.#hass);
        const legend = (this.#frame ?? []).filter(({ marker, trail }) => marker || trail?.length > 1)
          .map(({ id, day, fitStart, fitEnd }, index) => {
            const picture = !hideAvatars && this.#markerPicture(id);
            let distance;
            if (!hideDistance) {
              distance = formatDistance(tripDistance(day, fitStart, fitEnd), unit, this.#language);
            }
            return {
              id, name: hideNames ? this.#text.trackNumber(index + 1) : this.#name(id), color: this.#color(id),
              picture: picture && (this.#hass.hassUrl?.(picture) ?? picture), distance,
            };
          });
        return paintMapViewport(map.shadowRoot.querySelector("#map"), this.#nodes.message, legend, { hideNames, hideAvatars });
      });
      if (this.isConnected) downloadFile(name, blob);
    } catch {
      status.textContent = this.#text.screenshotError;
    } finally {
      this.#savingMap = false;
      this.#updateSaveMapButton();
    }
  }

  #exportTracks(format, hideNames) {
    if (this.#status || !this.#range || !Object.hasOwn(TRACK_FILE_TYPES, format)) return;
    const status = this.#nodes["export-status"];
    status.textContent = "";
    const ids = this.#entities.filter((id) => this.#visible(id));
    if (!ids.length) return;
    try {
      const { start, end } = this.#range;
      const suffix = `${filenameTime(this.#clock, start)}_${filenameTime(this.#clock, end)}`;
      const files = ids.map((id, index) => {
        const day = this.#history.get(id)?.day ?? [];
        const first = countThrough(day, start, false);
        const last = countThrough(day, end);
        const stem = hideNames ? `track-${String(index + 1).padStart(String(ids.length).length, "0")}` : id;
        return { name: `${stem}_${suffix}.${format}`, contents: trackFile(day.slice(first, last), format) };
      });
      if (files.length === 1) {
        const [{ name, contents }] = files;
        const type = TRACK_FILE_TYPES[format];
        downloadFile(name, new Blob([contents], { type }));
      } else {
        downloadFile(`location-history_${suffix}_${format}.zip`, storedZip(files));
      }
    } catch {
      status.textContent = this.#text.trackExportError;
    }
  }

  #name(id) {
    return entityName(this.#hass?.states, id, this.#history.get(id)?.name);
  }

  #markerPicture(id) {
    return this.#hass.states[id]?.attributes.entity_picture;
  }

  #updateManageButton() {
    this.#nodes["manage-entities"].hidden = this.#preview || !this.#hass?.user?.is_admin ||
      !editableCardPath(this);
  }

  #syncEntities() {
    if (!this.#config) return {};
    const states = this.#hass?.states ?? {};
    const people = observedPeople(this.#config, states);
    const trackers = this.#config.entities.filter(isTracker);
    const entities = [...people, ...trackers];
    const explicit = new Set(this.#config.entities);
    const defaults = new Set([...trackers, ...people.filter((id) =>
      explicit.has(id) || hasLinkedGpsTracker(states[id], states))]);
    const entitiesChanged = entities.length !== this.#entities.length ||
      entities.some((id, index) => id !== this.#entities[index]);
    const defaultsChanged = defaults.size !== this.#defaultVisibility.size ||
      [...defaults].some((id) => !this.#defaultVisibility.has(id));
    if (entitiesChanged) this.#entities = entities;
    this.#defaultVisibility = defaults;
    this.#renderEntities();
    return { entitiesChanged, defaultsChanged };
  }

  #visible(id) {
    return this.#visibilityOverrides.get(id) ?? this.#defaultVisibility.has(id);
  }

  #restoreVisibility() {
    if (!this.#visibilityKey) return;
    try {
      const storage = window.localStorage;
      const overrides = new Map();
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (!key?.startsWith(this.#visibilityKey)) continue;
        const value = storage.getItem(key);
        if (value === "true" || value === "false") {
          overrides.set(key.slice(this.#visibilityKey.length), value === "true");
        }
      }
      this.#visibilityOverrides = overrides;
    } catch {
      // Keep the current preferences if browser storage is unavailable.
    }
  }

  #updateVisibility(key, value) {
    if (!this.#visibilityKey || !key?.startsWith(this.#visibilityKey)) return;
    const id = key.slice(this.#visibilityKey.length);
    if (value === "true" || value === "false") this.#visibilityOverrides.set(id, value === "true");
    else this.#visibilityOverrides.delete(id);
    if (this.#window && !this.#status && this.#history.size) this.#updatePlaybackBounds();
    this.#renderEntities();
    this.#renderFrame();
  }

  #onVisibilityStorage = (event) => this.#updateVisibility(event.key, event.newValue);

  #onVisibilityEvent = (event) => {
    const { source, key, value } = event.detail ?? {};
    if (source !== this) this.#updateVisibility(key, value);
  };

  #toggleVisibility(id) {
    const visible = !this.#visible(id);
    this.#visibilityOverrides.set(id, visible);
    if (this.#window && !this.#status && this.#history.size) this.#updatePlaybackBounds();
    this.#renderEntities();
    this.#renderFrame();
    if (!this.#visibilityKey) return;
    const key = this.#visibilityKey + id;
    const value = String(visible);
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Other cards in this page can still receive the change.
    }
    window.dispatchEvent(new CustomEvent(visibilityEvent, { detail: { key, value, source: this } }));
  }

  // Each visible entity's distance travelled within the playback range, beside its name
  // (show_distance; distance_unit). Recalculated only when the range or its samples change.
  #renderDistances(entries) {
    const unit = lengthUnit(this.#config?.distanceUnit, this.#hass);
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    for (const row of this.#nodes.movement.children) {
      const label = row.querySelector(".entity-distance");
      if (!label) continue;
      const entry = this.#config?.showDistance ? byId.get(row.dataset.entity) : undefined;
      let text = "";
      if (entry && entry.fitEnd > entry.fitStart) {
        const key = [entry.fitStart, entry.fitEnd, entry.day.length, entry.day.at(-1)?.second, unit, this.#language].join("|");
        let cached = this.#distances.get(entry.id);
        if (cached?.key !== key) {
          cached = { key, text: formatDistance(tripDistance(entry.day, entry.fitStart, entry.fitEnd), unit, this.#language) };
          this.#distances.set(entry.id, cached);
        }
        text = cached.text;
      }
      if (label.textContent !== text) {
        label.textContent = text;
        label.title = text ? this.#text.distanceTravelled(text) : "";
      }
    }
  }

  #renderEntities() {
    if (!this.#config) return;
    const container = this.#nodes.movement;
    const ids = this.#entities;
    if (ids.length !== container.children.length ||
        ids.some((id, index) => container.children[index]?.dataset.entity !== id)) {
      container.replaceChildren(...ids.map((id) => {
        const row = document.createElement("div");
        row.className = "movement-row";
        row.dataset.entity = id;
        row.style.setProperty("--entity-color", this.#color(id));
        const button = document.createElement("button");
        button.type = "button";
        button.className = "visibility";
        const eye = document.createElement("ha-icon");
        eye.className = "eye";
        eye.setAttribute("aria-hidden", "true");
        const color = document.createElement("span");
        color.className = "entity-color";
        color.setAttribute("aria-hidden", "true");
        const name = document.createElement("span");
        name.className = "entity-name";
        const distance = document.createElement("span");
        distance.className = "entity-distance";
        const warning = document.createElement("ha-icon");
        warning.className = "tracker-warning";
        warning.setAttribute("icon", "mdi:alert-outline");
        warning.setAttribute("aria-hidden", "true");
        warning.hidden = true;
        const text = document.createElement("span");
        text.className = "entity-text";
        text.append(name, distance);
        button.append(eye, color, text, warning);
        button.addEventListener("click", () => this.#toggleVisibility(id));
        const track = document.createElement("div");
        track.className = "movement-track";
        track.setAttribute("role", "img");
        row.append(button, track);
        return row;
      }));
    }
    for (const row of container.children) {
      const button = row.firstElementChild;
      const [eye, , text, warning] = button.children;
      const nameLabel = text.firstElementChild;
      const id = row.dataset.entity;
      const name = this.#name(id);
      if (nameLabel.textContent !== name) {
        nameLabel.textContent = name;
        this.#frame = undefined;
      }
      const missing = isTracker(id) && this.#hass && !hasCoordinates(this.#hass.states[id]?.attributes);
      warning.hidden = !missing;
      const visible = this.#visible(id);
      row.toggleAttribute("data-hidden", !visible);
      eye.setAttribute("icon", visible ? "mdi:eye-outline" : "mdi:eye-off-outline");
      const action = `${visible ? this.#text.hide : this.#text.show} ${name}`;
      button.title = missing ? `${action} · ${this.#text.noGps}` : action;
      button.setAttribute("aria-label", `${this.#text.visibility} · ${name}`);
      button.setAttribute("aria-pressed", String(visible));
    }
    this.#renderDistances(this.#frame ?? []);
  }

  #renderMovement() {
    if (!this.#window || !this.#config) return;
    const threshold = `${this.#config.movementThreshold} m`;
    const zones = this.#config.showZones ? zonesFrom(this.#hass?.states) : [];
    this.#nodes.movement.toggleAttribute("data-zones", zones.length > 0);
    const end = Math.min(this.#window.last, this.#now());
    for (const row of this.#nodes.movement.children) {
      const track = row.lastElementChild;
      const series = this.#history.get(row.dataset.entity);
      const intervals = series?.movement ?? [];
      const description = intervals.length ? this.#text.movement : this.#text.noMovement;
      track.title = `${this.#text[this.#status] ?? description} · ${threshold}`;
      track.setAttribute("aria-label", track.title);
      const stays = zones.length && series ? zoneStays(series.day, series.baseline, zones, end) : [];
      track.replaceChildren(...stays.map((stay) => this.#zoneStay(stay)).filter(Boolean), ...intervals.map(({ start, end }) => {
        const segment = document.createElement("span");
        segment.className = "movement-segment";
        const startPercent = this.#percent(Math.floor(start));
        segment.style.left = `min(${startPercent}%, calc(100% - 2px))`;
        segment.style.width = `${this.#percent(Math.floor(end)) - startPercent}%`;
        const from = this.#display(start);
        const to = this.#display(end);
        segment.title = from === to ? from : `${from} – ${to}`;
        return segment;
      }));
    }
  }

  #zoneStay({ zone, start: stayStart, end: stayEnd }) {
    // Within the stretch shown: a stay that began the day before starts at the range's start.
    const start = Math.max(stayStart, this.#timeline.start);
    const end = Math.min(stayEnd, this.#timeline.last);
    if (end <= start) return undefined; // entirely outside the stretch shown
    const segment = document.createElement("span");
    segment.className = zone.passive ? "zone-stay passive" : "zone-stay";
    const startPercent = this.#percent(Math.floor(start));
    segment.style.left = `min(${startPercent}%, calc(100% - 2px))`;
    segment.style.width = `${this.#percent(Math.floor(end)) - startPercent}%`;
    const icon = document.createElement("ha-icon");
    icon.setAttribute("icon", zone.icon || (zone.id === "zone.home" ? "mdi:home" : "mdi:map-marker"));
    icon.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "zone-name";
    name.textContent = zone.name;
    segment.append(icon, name);
    const minutes = Math.round((end - start) / 60);
    const duration = this.#text.duration(Math.floor(minutes / 60), minutes % 60);
    segment.title = `${zone.name} · ${this.#display(start)} – ${this.#display(end)} (${duration})`;
    return segment;
  }

  // The stretch of time the timeline shows: the zoomed playback range, or the dates loaded.
  get #timeline() { return this.#view ?? this.#window; }

  #percent(second) {
    const { start, last } = this.#timeline;
    return last === start ? 0 : clamp((second - start) * 100 / (last - start), 0, 100);
  }

  #multiDay() { return this.#window && this.#timeline.last - this.#timeline.start > 26 * 3600; }

  #display(second) {
    return (this.#multiDay() ? this.#clock.displayDay : this.#clock.display).format(second * 1000);
  }

  #renderTicks() {
    if (!this.#window) return;
    const grid = this.#nodes["tick-grid"];
    const width = grid.clientWidth;
    if (!width) return;
    const { start, last } = this.#timeline;
    const span = last - start;
    const minimumStep = 72 * span / width;
    const week = 7 * secondsPerDay;
    const period = tickSteps.find((step) => step >= minimumStep) ?? Math.ceil(minimumStep / week) * week;
    const { display, tick, tickDay, tickDate } = this.#clock;
    let format = tick;
    if (period < 60) format = display;
    else if (period >= week) format = tickDate;
    else if (period >= secondsPerDay) format = tickDay;
    const ticks = [];
    for (let second = start; second <= last; second += period) {
      const tick = document.createElement("div");
      tick.className = "time-tick";
      tick.style.left = `${this.#percent(second)}%`;
      if (second === start || width * (last - second) >= 36 * span) {
        const label = document.createElement("span");
        label.textContent = format.format(second * 1000);
        tick.append(label);
      }
      ticks.push(tick);
    }
    grid.replaceChildren(...ticks);
  }

  // Zooms the timeline to `view` ({ start, last }), or back out to the dates loaded, and frames
  // the map on the playback range.
  #setView(view) {
    if (!this.#window) return;
    this.#view = view && (view.start > this.#window.start || view.last < this.#window.last) ? view : undefined;
    this.#renderMovement();
    this.#renderTicks();
    this.#renderFrame();
    this.#mapViewAdjusted = true;
    this.#fit(false);
  }

  #limits(kind) {
    const gap = this.#range.start === this.#range.end ? 0 : 1;
    if (kind === "start") return [this.#timeline.start, this.#range.end - gap];
    if (kind === "end") return [this.#range.start + gap, this.#timeline.last];
    return [this.#range.start, this.#range.end];
  }

  #setTimelineValue(kind, second) {
    if (kind === "cursor") {
      this.#seek(second);
      return;
    }
    const value = clamp(second, ...this.#limits(kind));
    if (this.#range[kind] === value) return;
    this.#range[kind] = value;
    this.#pause();
    this.#renderFrame({ fromTimeline: true });
  }

  #startDrag = (event) => {
    const trim = this.#nodes.trim;
    if (this.#drag || event.button !== 0 || this.#nodes.timeline.disabled) return;
    const button = event.target.closest("button");
    const handle = button?.dataset.handle;
    if (button && !handle) return;
    const bounds = trim.getBoundingClientRect();
    if (!bounds.width) return;
    if (!handle && (event.clientX < bounds.left || event.clientX > bounds.right)) return;

    event.preventDefault();
    const kind = handle ?? "cursor";
    const isEdge = kind !== "cursor";
    const position = isEdge
      ? bounds.left + bounds.width * this.#percent(this.#range[kind]) / 100
      : event.clientX;
    this.#drag = { kind, pointerId: event.pointerId, offset: event.clientX - position };
    const control = isEdge ? button : this.#nodes.timeline;
    if (!isEdge) control.setAttribute("data-pointer-focus", "");
    control.focus({ preventScroll: true });
    this.#nodes["timeline-area"].setPointerCapture(event.pointerId);
    if (isEdge) this.#pause();
    else this.#moveDrag(event);
  };

  #moveDrag = (event) => {
    if (this.#drag?.pointerId !== event.pointerId) return;
    const bounds = this.#nodes.trim.getBoundingClientRect();
    if (!bounds.width) return;
    const { start, last } = this.#timeline;
    const fraction = clamp((event.clientX - bounds.left - this.#drag.offset) / bounds.width, 0, 1);
    const second = start + Math.round(fraction * (last - start));
    this.#setTimelineValue(this.#drag.kind, second);
  };

  #handleTimelineKey = (event) => {
    const kind = event.target.dataset.handle;
    if (!kind || event.target.disabled) return;
    if (kind === "cursor") event.target.removeAttribute("data-pointer-focus");
    const [min, max] = this.#limits(kind);
    const value = kind === "cursor" ? Math.floor(this.#cursor) : this.#range[kind];
    const step = event.altKey ? 1 : event.shiftKey ? 300 : 60;
    const targets = {
      Home: min, End: max, PageUp: value + 900, PageDown: value - 900,
      ArrowLeft: value - step, ArrowDown: value - step, ArrowRight: value + step, ArrowUp: value + step,
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    this.#setTimelineValue(kind, targets[event.key]);
  };

  #seek(second) {
    this.#pause();
    this.#mapViewAdjusted = false;
    this.#cursor = second;
    this.#nodes.time.invalid = false;
    this.#renderFrame({ followPositions: true, fromTimeline: true });
    this.#nodes.time.value = this.#clock.timeAt(Math.floor(this.#cursor));
  }

  #start() {
    if (!this.#window || this.#nodes.play.disabled) return;
    if (this.#cursor >= this.#range.end || Math.floor(this.#cursor) === this.#latestPosition) {
      this.#cursor = this.#range.start;
    }
    this.#lastTick = performance.now();
    this.#animation = requestAnimationFrame(this.#tick);
    // Play follows the markers again, even after the map was moved by hand.
    this.#mapViewAdjusted = false;
    this.#updatePlay();
    this.#renderFrame();
  }

  #tick = (time) => {
    const elapsed = Math.min(250, time - this.#lastTick) / 1000;
    this.#lastTick = time;
    // At 1×, advance one historical minute per real second.
    this.#cursor = Math.min(this.#range.end, this.#cursor + elapsed * 60 * this.#playbackSpeed);
    this.#renderFrame();
    if (this.#cursor === this.#range.end) this.#pause();
    else if (this.#animation !== undefined) this.#animation = requestAnimationFrame(this.#tick);
  };

  #pause() {
    if (this.#animation !== undefined) cancelAnimationFrame(this.#animation);
    this.#animation = undefined;
    this.#updatePlay();
  }

  #updatePlay() {
    const running = this.#animation !== undefined;
    this.#nodes.play.querySelector("span").textContent = running ? this.#text.pause : this.#text.play;
    this.#nodes.play.querySelector("ha-icon").setAttribute("icon", running ? "mdi:pause" : "mdi:play");
  }

  #updateSpeed() {
    const button = this.#nodes["speed-button"];
    const label = `${this.#playbackSpeed}×`;
    button.querySelector("span").textContent = label;
    button.setAttribute("aria-label", `${this.#text.speed} · ${label}`);
    for (const option of this.#nodes.speed.querySelectorAll("ha-dropdown-item")) {
      option.selected = Number(option.value) === this.#playbackSpeed;
    }
  }

  #renderTimeline(now, disabled) {
    const nodes = this.#nodes;
    const { start, end } = this.#range;
    const startLabel = this.#display(start);
    const endLabel = this.#display(end);
    const cursorLabel = this.#display(now);
    nodes.trim.style.setProperty("--clip-start", `${this.#percent(start)}%`);
    nodes.trim.style.setProperty("--clip-end", `${this.#percent(end)}%`);
    nodes["timeline-plot"].style.setProperty("--playhead", `${this.#percent(now)}%`);
    nodes.trim.setAttribute("aria-disabled", String(disabled));
    nodes.start.textContent = startLabel;
    nodes.end.textContent = endLabel;
    nodes.output.textContent = cursorLabel;
    for (const [kind, control, value, label] of [
      ["start", nodes["range-start"], start, startLabel],
      ["cursor", nodes.timeline, now, cursorLabel],
      ["end", nodes["range-end"], end, endLabel],
    ]) {
      const [min, max] = this.#limits(kind);
      control.disabled = disabled;
      control.title = `${control.getAttribute("aria-label")} · ${label}`;
      control.setAttribute("aria-valuemin", String(disabled ? value : min));
      control.setAttribute("aria-valuemax", String(disabled ? value : max));
      control.setAttribute("aria-valuenow", String(value));
      control.setAttribute("aria-valuetext", label);
    }
    const defaults = this.#defaultRange();
    nodes["reset-range"].disabled = disabled || (start === defaults.start && end === defaults.end);
  }

  #renderFrame({ followPositions = false, fromTimeline = false } = {}) {
    if (!this.#window) return;
    const { start, last } = this.#window;
    const cursor = this.#cursor;
    this.#cursor = clamp(cursor, this.#range.start, this.#range.end);
    const now = Math.floor(this.#cursor);
    // The controls select whole seconds, including samples within that second.
    const sampleLimit = now + 1;
    const nodes = this.#nodes;
    if (nodes.time !== this.shadowRoot.activeElement) nodes.time.value = this.#clock.timeAt(now);
    this.#renderTimeline(now, Boolean(this.#status) || last <= start);

    const shown = this.#entities.filter((id) => this.#visible(id));
    const entries = shown.map((id) => {
      const series = this.#history.get(id);
      const day = series?.day ?? [];
      const markerCount = countThrough(day, sampleLimit, false);
      const marker = day[markerCount - 1] ?? series?.baseline;
      const trail = series?.trail;
      return {
        id, trail, day,
        first: trail ? countThrough(trail, this.#range.start, false) : 0,
        elapsed: trail ? countThrough(trail, sampleLimit, false) : 0,
        end: trail ? (this.#range.end === last ? trail.length : countThrough(trail, this.#range.end + 1, false)) : 0,
        fitStart: countThrough(day, this.#range.start, false),
        fitEnd: countThrough(day, this.#range.end + 1, false),
        hasHistory: Boolean(day.length || series?.baseline),
        marker, picture: marker && this.#markerPicture(id),
      };
    });
    const hasHistory = entries.some((entry) => entry.hasHistory);
    const hasPosition = entries.some(({ marker }) => marker);
    const hasDaySamples = entries.some(({ day }) => day.length);
    if (!hasDaySamples && this.#animation !== undefined) this.#pause();
    const status = this.#mapError ? "mapError" : this.#status ||
      (!this.#entities.length ? "noEntities" :
        !shown.length ? "hidden" : !hasHistory ? "noHistory" : !hasPosition ? "noPosition" : "");
    nodes.message.textContent = status === "loading" ? this.#loadingMessage() : this.#text[status] ?? "";
    nodes.message.hidden = !status;
    nodes.play.disabled = !hasDaySamples || this.#range.end <= this.#range.start || Boolean(this.#status);
    nodes.refresh.disabled = this.#status === "loading";
    nodes.time.disabled = Boolean(this.#status);
    nodes.dates.disabled = this.#status === "loading";
    nodes["export-trigger"].disabled = Boolean(this.#status) || !shown.length;
    this.#updateSaveMapButton();
    if (!this.#map) {
      nodes.fit.disabled = true;
      return;
    }

    const previous = this.#frame ?? [];
    const visibilityChanged = !this.#frame || previous.length !== entries.length ||
      entries.some(({ id }, index) => previous[index]?.id !== id);
    // Zones on the map (show_zones), drawn by Home Assistant's map like its Map card does.
    const zoneStates = this.#config.showZones
      ? Object.values(this.#hass?.states ?? {}).filter((state) =>
        state.entity_id.startsWith("zone.") && hasCoordinates(state.attributes))
      : [];
    const zoneKey = JSON.stringify(zoneStates.map(({ entity_id: id, attributes: a }) =>
      [id, a.latitude, a.longitude, a.radius, a.icon, a.passive, a.friendly_name]));
    const zonesChanged = zoneKey !== this.#zoneKey;
    this.#zoneKey = zoneKey;
    const markersChanged = visibilityChanged || zonesChanged || entries.some(({ marker, picture }, index) =>
      marker !== previous[index]?.marker || picture !== previous[index]?.picture);
    const pathsChanged = visibilityChanged || entries.some(({ trail, first, elapsed, end }, index) => {
      const old = previous[index];
      return trail !== old.trail || first !== old.first || elapsed !== old.elapsed || end !== old.end;
    });
    if (markersChanged) {
      const states = {};
      const entities = [];
      const markers = entries.filter(({ marker }) => marker)
        .map((entry) => ({ ...entry, name: this.#name(entry.id) }));
      const labels = markerLabels(markers);
      for (const { id, marker, name, picture } of markers) {
        const label = labels.get(id);
        const attributes = { ...marker.attributes, friendly_name: name, entity_picture: picture };
        const entity = { entity_id: id, color: this.#color(id), name, hide_accuracy: true };
        // The native map uses attribute labels for text markers and keeps name as the accessible title.
        if (label !== undefined) {
          attributes[markerLabelAttribute] = label;
          entity.label_mode = "attribute";
          entity.attribute = markerLabelAttribute;
        }
        states[id] = {
          entity_id: id,
          state: marker.state,
          attributes,
          last_changed: marker.timestamp.toISOString(),
          last_updated: marker.timestamp.toISOString(),
        };
        entities.push(entity);
      }
      for (const zone of zoneStates) {
        states[zone.entity_id] = zone;
        entities.push({ entity_id: zone.entity_id });
      }
      this.#markerStates = states;
      this.#map.entities = entities;
      this.#provideStates?.(states);
    }
    if (pathsChanged) {
      const context = [];
      const selected = [];
      for (const { id, trail, first, elapsed, end } of entries) {
        if (!trail) continue;
        const color = this.#color(id);
        const name = this.#name(id);
        for (const { points, faded } of trailSections(trail, first, elapsed, end)) {
          (faded ? context : selected).push({
            points, color: faded ? `${color}59` : color, name, fullDatetime: true,
          });
        }
      }
      this.#map.paths = [...context, ...selected];
      requestAnimationFrame(() => this.#applyLines());
    }
    nodes.fit.disabled = !entries.some(({ fitStart, fitEnd }) => fitEnd > fitStart);
    this.#frame = entries;
    this.#renderDistances(entries);
    // During playback the map follows the markers until the user pans or zooms it; seeking on
    // the timeline or pressing Play follows them again.
    if (followPositions || ((this.#animation !== undefined || cursor !== this.#cursor) && !this.#mapViewAdjusted)) {
      this.#keepMarkersInView(entries, { fromTimeline });
    }
  }

  #color(id) { return sampleColors[this.#entities.indexOf(id) % sampleColors.length]; }

  // "Show paths" off: hide the lines between the recorded points and keep the points.
  // The native map draws each path as a line layer and a point layer, so only the line
  // layers are hidden (and re-hidden whenever the map rebuilds its style).
  #applyLines() {
    const engine = this.#map?._engine;
    const show = this.#nodes.trails.checked;
    const map = engine?._map;
    if (map?.getStyle && map.setLayoutProperty) {
      if (!this.#linesHooked) {
        this.#linesHooked = map;
        map.on("styledata", () => this.#applyLines());
      }
      const want = show ? "visible" : "none";
      for (const layer of map.getStyle()?.layers ?? []) {
        if (!/^ha-map-path-\d+-lines$/.test(layer.id)) continue;
        if ((map.getLayoutProperty(layer.id, "visibility") ?? "visible") !== want) {
          map.setLayoutProperty(layer.id, "visibility", want);
        }
      }
      return;
    }
    const leaflet = engine?.leafletMap;
    if (!leaflet?.eachLayer) return;
    leaflet.eachLayer((layer) => {
      if (!layer.getLatLngs || layer.getRadius || !layer.setStyle) return;
      if (!this.#lineOpacity.has(layer)) this.#lineOpacity.set(layer, layer.options.opacity ?? 1);
      layer.setStyle({ opacity: show ? this.#lineOpacity.get(layer) : 0 });
    });
  }

  #keepMarkersInView(entries, { fromTimeline = false } = {}) {
    const engine = this.#map._engine;
    const map = engine?._map;
    const leaflet = engine?.leafletMap;
    const camera = map ?? leaflet;
    if (this.#cameraFollow && this.#cameraFollow.camera === camera) {
      this.#cameraFollow.pending = { fromTimeline };
      return;
    }
    if (this.#cameraFollow) this.#cancelCameraFollow();

    const view = engine?.getView?.();
    const { clientWidth: width, clientHeight: height } = this.#nodes["map-area"];
    if (!view || !engine.fitBounds || !width || !height) return;

    const points = entries.flatMap(({ marker }) => marker ? [marker.point] : []);
    if (!points.length) return;
    // Choose the nearest copy of each point in a wrapped map.
    const nearView = points.map(([lat, lng]) => [lat, lng + 360 * Math.round((view.center[1] - lng) / 360)]);
    const pixels = nearView.map(([lat, lng]) =>
      map?.project?.([lng, lat]) ?? leaflet?.latLngToContainerPoint?.([lat, lng]));
    const markerSize = parseFloat(getComputedStyle(this.#map).getPropertyValue("--ha-marker-size")) || 48;
    // Include the marker footprint before adding room around the avatars and names.
    const side = Math.min(Math.max(markerSize / 2 + 4, Math.min(points.length, 4) * 18 + 6), width * 0.45);
    const top = Math.min(markerSize + 22, height * 0.65);
    const bottom = Math.min(12, height * 0.1);
    const extraX = Math.min(64, width * 0.08, (width - 2 * side) / 4);
    const extraY = Math.min(64, height * 0.09, (height - top - bottom) / 4);

    let offset;
    if (pixels.every(Boolean)) {
      const xs = pixels.map(({ x }) => x);
      const ys = pixels.map(({ y }) => y);
      const left = Math.min(...xs);
      const right = Math.max(...xs);
      const upper = Math.min(...ys);
      const lower = Math.max(...ys);
      const spareX = width - 2 * side - (right - left);
      const spareY = height - top - bottom - (lower - upper);
      // A tighter group can use the full margin. For a group that just fits,
      // decrease the trigger margin so a pan does not repeatedly re-center it.
      const triggerX = Math.min(16, extraX / 2, Math.max(0, spareX / 4));
      const triggerY = Math.min(16, extraY / 2, Math.max(0, spareY / 4));
      if (left >= side + triggerX && right <= width - side - triggerX &&
          upper >= top + triggerY && lower <= height - bottom - triggerY) return;
      if (spareX >= 0 && spareY >= 0 && camera?.panBy) {
        offset = [(left + right - width) / 2, (upper + lower - height - top + bottom) / 2];
      }
    } else if (nearView.every((point) => engine.containsLocation?.(point))) {
      return;
    }

    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (animate && camera?.once && camera.off) this.#trackCameraFollow(camera);
    if (fromTimeline) this.#mapViewAdjusted = false;
    this.#movingMapForPlayback = true;
    try {
      if (offset) {
        camera.panBy(offset, { animate, duration: map ? 380 : 0.38 });
        return;
      }

      // Fit with extra room so markers do not land directly against the trigger zone.
      engine.fitBounds(compactFollowBounds(nearView, view.center[1]), {
        maxZoom: view.zoom,
        pad: 0,
        animate,
        fly: Boolean(leaflet && animate),
        padding: { top: top + extraY, right: side + extraX, bottom: bottom + extraY, left: side + extraX },
      });
    } finally {
      this.#movingMapForPlayback = false;
    }
  }

  #trackCameraFollow(camera) {
    // Finish any earlier camera motion before listening for this transition.
    camera.stop?.();
    const transition = { camera, pending: undefined, cleanup: undefined };
    const finish = () => queueMicrotask(() => {
      if (this.#cameraFollow !== transition) return;
      transition.cleanup();
      this.#cameraFollow = undefined;
      if (transition.pending && this.isConnected && this.#frame) {
        this.#keepMarkersInView(this.#frame, transition.pending);
      }
    });
    const timeout = setTimeout(finish, 4000);
    transition.cleanup = () => {
      clearTimeout(timeout);
      camera.off("moveend", finish);
    };
    this.#cameraFollow = transition;
    camera.once("moveend", finish);
  }

  // Forget the marker following under way, leaving the camera as it is.
  #dropCameraFollow() {
    const transition = this.#cameraFollow;
    if (!transition) return;
    this.#cameraFollow = undefined;
    transition.cleanup();
  }

  #cancelCameraFollow() {
    const transition = this.#cameraFollow;
    if (!transition) return;
    this.#cameraFollow = undefined;
    transition.cleanup();
    transition.camera.stop?.();
  }

  #fit(wholeDay, { onlyIfOutside = false } = {}) {
    if (!this.#map || !this.#frame) return;
    const points = [];
    for (const { id, day, fitStart, fitEnd } of this.#frame) {
      if (wholeDay) {
        const series = this.#history.get(id);
        for (const { point } of series?.trail ?? []) points.push(point);
        if (series?.baseline) points.push(series.baseline.point);
      } else {
        for (let index = fitStart; index < fitEnd; index++) points.push(day[index].point);
      }
    }
    if (points.length && (!onlyIfOutside || points.some((point) => !this.#map.containsLocation(point)))) {
      this.#cancelCameraFollow();
      this.#map.fitBounds(points, { pad: 0.18 });
    }
  }
}

const editorSchema = (text) => [
  { name: "people", selector: { entity: { multiple: true, filter: [{ domain: "person" }] } } },
  { name: "trackers", selector: { entity: { multiple: true, filter: [{ domain: "device_tracker" }] } } },
  { name: "title", selector: { text: {} } },
  { name: "movement_threshold", selector: { number: { mode: "box", min: 0.1, step: 0.1 } } },
  { name: "show_trails", selector: { boolean: {} } },
  { name: "show_distance", selector: { boolean: {} } },
  { name: "show_zones", selector: { boolean: {} } },
  { name: "distance_unit", selector: { select: { mode: "dropdown", options: [
    { value: "auto", label: text.distanceAuto }, { value: "km", label: text.kilometers },
    { value: "mi", label: text.miles },
  ] } } },
  { name: "zoom_to_playback", selector: { boolean: {} } },
];

class LocationHistoryCardEditor extends HTMLElement {
  #config;
  #hass;
  #text = copy.en;
  #form;
  #description;
  #warning;
  #formPeople = [];

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display: grid; gap: 12px; }
        p { margin: 0; color: var(--secondary-text-color); }
        ha-alert[hidden] { display: none; }
      </style>
      <p></p>
      <ha-form></ha-form>
      <ha-alert alert-type="warning" role="status" hidden></ha-alert>`;
    this.#description = root.querySelector("p");
    this.#form = root.querySelector("ha-form");
    this.#warning = root.querySelector("ha-alert");
    this.#form.schema = editorSchema(this.#text);
    this.#form.computeLabel = ({ name }) => ({
      people: this.#text.people,
      trackers: this.#text.trackers,
      title: this.#text.title,
      movement_threshold: this.#text.threshold,
      show_trails: this.#text.trails,
      show_distance: this.#text.showDistance,
      show_zones: this.#text.showZones,
      distance_unit: this.#text.distanceUnit,
      zoom_to_playback: this.#text.zoomToPlayback,
    })[name];
    this.#form.addEventListener("value-changed", this.#formChanged);
  }

  set hass(hass) {
    const hadStates = Boolean(this.#hass?.states);
    this.#hass = hass;
    const text = hass.language?.toLowerCase().startsWith("zh") ? copy.zh : copy.en;
    if (text !== this.#text || !this.#form.schema) this.#form.schema = editorSchema(text);
    this.#text = text;
    this.#description.textContent = this.#text.peopleAuto;
    this.#form.hass = hass;
    if (!hadStates && hass.states) this.#updateForm();
    this.#updateWarning();
  }

  setConfig(config) {
    this.#config = config;
    this.#updateForm();
    this.#updateWarning();
  }

  #updateForm() {
    const config = this.#config;
    if (!config) return;
    this.#formPeople = observedPeople(config, this.#hass?.states);
    this.#form.data = {
      people: this.#formPeople,
      trackers: [...new Set((config.entities ?? []).map(entityId).filter(isTracker))],
      title: config.title,
      movement_threshold: config.movement_threshold ?? defaultMovementThreshold,
      show_trails: config.show_trails !== false,
      show_distance: config.show_distance !== false,
      show_zones: config.show_zones !== false,
      distance_unit: config.distance_unit ?? "auto",
      zoom_to_playback: config.zoom_to_playback === true,
    };
  }

  #formChanged = (event) => {
    event.stopPropagation();
    if (!this.#config) return;
    const value = event.detail.value;
    const previous = this.#config.entities ?? [];
    const people = new Set((value.people ?? []).filter(isPerson));
    const excluded = new Set(this.#config.excluded_people ?? []);
    for (const id of this.#formPeople) {
      if (!people.has(id)) excluded.add(id);
    }
    for (const id of people) excluded.delete(id);
    this.#formPeople = [...people];

    const trackers = new Set((value.trackers ?? []).filter(isTracker));
    const entities = previous.filter((entry) => {
      const id = entityId(entry);
      return isPerson(id) ? people.delete(id) : trackers.delete(id);
    });
    // People already exposed as states are discovered automatically.
    entities.push(...[...people].filter((id) => !this.#hass?.states?.[id]));
    entities.push(...trackers);
    const config = { ...this.#config };
    if (excluded.size) config.excluded_people = [...excluded];
    else delete config.excluded_people;
    if (entities.length) config.entities = entities;
    else delete config.entities;
    if (value.title) config.title = value.title;
    else delete config.title;
    if (Number.isFinite(value.movement_threshold) && value.movement_threshold > 0) {
      if (value.movement_threshold === defaultMovementThreshold) delete config.movement_threshold;
      else config.movement_threshold = value.movement_threshold;
    }
    if (value.show_trails === false) config.show_trails = false;
    else delete config.show_trails;
    if (value.show_distance === false) config.show_distance = false;
    else delete config.show_distance;
    if (value.show_zones === false) config.show_zones = false;
    else delete config.show_zones;
    if (distanceUnits.includes(value.distance_unit) && value.distance_unit !== "auto") config.distance_unit = value.distance_unit;
    else delete config.distance_unit;
    if (value.zoom_to_playback === true) config.zoom_to_playback = true;
    else delete config.zoom_to_playback;
    this.#config = config;
    this.#updateWarning();
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config }, bubbles: true, composed: true,
    }));
  };

  #updateWarning() {
    if (!this.#hass || !this.#config) return;
    const { states } = this.#hass;
    const missing = (this.#config.entities ?? []).map(entityId).filter((id) =>
      isTracker(id) && !hasCoordinates(states[id]?.attributes));
    const message = missing.length
      ? `${missing.map((id) => entityName(states, id)).join(" · ")} · ${this.#text.noGps}`
      : "";
    if (this.#warning.textContent !== message) this.#warning.textContent = message;
    this.#warning.hidden = !missing.length;
  }
}

if (!customElements.get(tag)) {
  customElements.define(tag, LocationHistoryCard);
  customElements.define(`${tag}-editor`, LocationHistoryCardEditor);
  (window.customCards ??= []).push({
    type: tag,
    name: "Location History",
    description: "Browse and replay recorded GPS locations on the Home Assistant map.",
    preview: false,
  });
}

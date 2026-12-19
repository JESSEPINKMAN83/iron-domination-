import { MAP_IDS, MAP_PRESETS, sanitizeMapId, type MapId } from '../content/maps';

let nextId = 0;
/** A native picker stays usable with ten maps on both phones and desktops. */
export function createMapSelector(initial: MapId, onChange: (map: MapId) => void, localMatch=true) {
  const root = document.createElement('div'); root.className = 'war-field war-map-selector';
  const label = document.createElement('label'); label.className = 'war-field__label'; label.textContent = 'MAP';
  const select = document.createElement('select'); select.id = `battlefield-map-${++nextId}`;
  label.htmlFor = select.id;
  const description = document.createElement('p'); description.className = 'war-map-selector__description'; description.id = `${select.id}-description`;
  select.setAttribute('aria-describedby',description.id);
  for (const map of MAP_IDS) {
    if(!localMatch && map==='bellavista')continue;
    const option = document.createElement('option'); option.value = map; option.textContent = MAP_PRESETS[map].label;
    select.appendChild(option);
  }
  const render = () => { description.textContent = MAP_PRESETS[select.value as MapId].description; };
  select.value = !localMatch && initial==='bellavista'?'highlands':initial; render();
  select.onchange = () => {
    const map = sanitizeMapId(select.value);
    if (!map) return;
    render(); onChange(map);
  };
  root.append(label,select,description);
  return { root, value: () => select.value as MapId,
    setValue: (map: MapId) => { select.value=map; render(); },
    setDisabled: (disabled: boolean) => { select.disabled=disabled; },
  };
}

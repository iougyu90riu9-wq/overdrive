// Rows shown by the pause overlay. Pure data so labels and gating can be
// validated headlessly; PauseScene maps each id to a behaviour. Save selection
// lives in the starting menu, not here — quitting to it is the only way to
// switch profiles.

export function pauseActions({ traffic = true, weather = 'clear', fps = false, career = false, inEvent = false } = {}) {
  return [
    { id: 'resume', label: 'RESUME', primary: true },
    { id: 'restart', label: inEvent ? 'RESTART EVENT' : 'RESTART RUN' },
    { id: 'traffic', label: 'TRAFFIC · ' + (traffic ? 'ON' : 'OFF') },
    { id: 'weather', label: 'WEATHER · ' + String(weather).toUpperCase() },
    { id: 'fps', label: 'FPS COUNTER · ' + (fps ? 'ON' : 'OFF') },
    // The free build studio is a sandbox convenience; career stays physical.
    { id: 'garage', label: 'RETURN TO BUILD STUDIO', enabled: !career },
    { id: 'place', label: 'RETURN TO GARAGE', enabled: career },
    { id: 'menu', label: 'RETURN TO MAIN MENU' },
  ];
}

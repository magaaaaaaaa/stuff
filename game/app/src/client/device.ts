const KEY = "deviceId";

/** Random UUID kept in localStorage; the only identifier the game has. */
export function getDeviceId(): string {
  let id = localStorage.getItem(KEY);
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}

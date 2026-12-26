// globalTeardown der Server-E2E: läuft vor dem Beenden des webServer und löscht die Wegwerf-DB.
export default async function teardown() {
  const res = await fetch('http://127.0.0.1:4174/__e2e/drop-db', { method: 'POST' });
  if (res.status !== 204) throw new Error(`Wegwerf-DB nicht gelöscht (Status ${res.status})`);
}

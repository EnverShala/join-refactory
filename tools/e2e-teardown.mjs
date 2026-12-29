// globalTeardown der Server-E2E: läuft vor dem Beenden des webServer und löscht beide Wegwerf-DBs.
export default async function teardown() {
  const failed = [];
  for (const port of [4174, 4175]) {
    const res = await fetch(`http://127.0.0.1:${port}/__e2e/drop-db`, { method: 'POST' });
    if (res.status !== 204) failed.push(`Port ${port}: Status ${res.status}`);
  }
  if (failed.length) throw new Error(`Wegwerf-DB nicht gelöscht (${failed.join(', ')})`);
}

import postgres from 'postgres';

export function createSql({ databaseUrl, dbPoolMax = 10 }) {
  return postgres(databaseUrl, {
    max: dbPoolMax,
    connect_timeout: 5,
    idle_timeout: 30,
    onnotice: () => {},
  });
}

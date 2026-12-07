export async function importDb() {
  throw new Error('استيراد SQLite متاح في نسخة Android فقط.');
}

export async function exportDb(state) {
  const name = `daftar-al-duyun-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
  return { name, uri: '', location: 'مجلد التنزيلات في المتصفح' };
}

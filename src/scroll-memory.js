const offsets = new Map();

export const scrollKey = (view, dt) => `${view}:${dt}`;

export const readScroll = (view, dt) => offsets.get(scrollKey(view, dt)) || 0;

export const writeScroll = (view, dt, y) => {
  const value = Math.max(0, Number(y) || 0);
  if (value > 0) offsets.set(scrollKey(view, dt), value);
  else offsets.delete(scrollKey(view, dt));
};

export const clearScroll = () => offsets.clear();

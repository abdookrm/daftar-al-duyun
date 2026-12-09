export const sanitizeStateForStorage = (state) => {
  const cloud = state?.settings?.cloud;
  if (!cloud || !Object.prototype.hasOwnProperty.call(cloud, "telegramToken"))
    return state;
  const safeCloud = { ...cloud };
  delete safeCloud.telegramToken;
  return { ...state, settings: { ...state.settings, cloud: safeCloud } };
};

export const hasTelegramTokenField = (state) =>
  Object.prototype.hasOwnProperty.call(
    state?.settings?.cloud || {},
    "telegramToken",
  );

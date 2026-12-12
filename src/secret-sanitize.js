export const sanitizeStateForStorage = (state) => {
  const cloud = state?.settings?.cloud;
  if (
    !cloud ||
    (!Object.prototype.hasOwnProperty.call(cloud, "telegramToken") &&
      !Object.prototype.hasOwnProperty.call(cloud, "telegramDeviceToken") &&
      !Object.prototype.hasOwnProperty.call(cloud, "telegramAccountToken"))
  )
    return state;
  const safeCloud = { ...cloud };
  delete safeCloud.telegramToken;
  delete safeCloud.telegramDeviceToken;
  delete safeCloud.telegramAccountToken;
  return { ...state, settings: { ...state.settings, cloud: safeCloud } };
};

export const hasTelegramTokenField = (state) => {
  const cloud = state?.settings?.cloud || {};
  return (
    Object.prototype.hasOwnProperty.call(cloud, "telegramToken") ||
    Object.prototype.hasOwnProperty.call(cloud, "telegramDeviceToken") ||
    Object.prototype.hasOwnProperty.call(cloud, "telegramAccountToken")
  );
};

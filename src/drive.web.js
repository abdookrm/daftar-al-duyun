export const cfg = () => {};
export const silent = async () => false;
export const signIn = async () => {
  throw new Error('تسجيل Google متاح في نسخة Android فقط.');
};
export const signOut = async () => {};
export const pull = async () => null;
export const push = async () => {};

import {GoogleSignin} from '@react-native-google-signin/google-signin';
const B='https://www.googleapis.com';
// ضع هنا معرّف عميل الويب (Web client ID) من Google Cloud Console
export const cfg=()=>GoogleSignin.configure({scopes:[B+'/auth/drive.appdata'],webClientId:'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com'});
export async function silent(){try{await GoogleSignin.signInSilently();return true}catch(e){return false}}
export async function signIn(){await GoogleSignin.hasPlayServices();await GoogleSignin.signIn()}
export const signOut=()=>GoogleSignin.signOut();
const tok=async()=>(await GoogleSignin.getTokens()).accessToken;
const ok=r=>{if(!r.ok)throw new Error('Drive '+r.status);return r};
async function find(t){
  const r=ok(await fetch(B+"/drive/v3/files?spaces=appDataFolder&q=name%3D'debts.json'&fields=files(id)",{headers:{Authorization:'Bearer '+t}}));
  return (await r.json()).files?.[0];
}
export async function pull(){
  const t=await tok(),f=await find(t);if(!f)return null;
  return await ok(await fetch(B+'/drive/v3/files/'+f.id+'?alt=media',{headers:{Authorization:'Bearer '+t}})).json();
}
export async function push(S){
  const t=await tok(),f=await find(t),body=JSON.stringify(S),h={Authorization:'Bearer '+t};
  if(f){ok(await fetch(B+'/upload/drive/v3/files/'+f.id+'?uploadType=media',{method:'PATCH',headers:{...h,'Content-Type':'application/json'},body}));return}
  const bd='b'+Date.now(),j='Content-Type: application/json\r\n\r\n';
  const m='--'+bd+'\r\n'+j+JSON.stringify({name:'debts.json',parents:['appDataFolder']})+'\r\n--'+bd+'\r\n'+j+body+'\r\n--'+bd+'--';
  ok(await fetch(B+'/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{...h,'Content-Type':'multipart/related; boundary='+bd},body:m}));
}

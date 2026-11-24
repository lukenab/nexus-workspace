import { STORAGE_KEYS } from "@/lib/storage";
import { NIGHT_FROM_HOUR, NIGHT_UNTIL_HOUR } from "@/lib/theme";

/**
 * Runs synchronously in <head> before first paint: applies the persisted theme,
 * sidebar state and scene veil/blur to <html> so nothing flashes on load.
 * Keep in sync with AppStateSync, which takes over after hydration.
 */
export const BOOT_SCRIPT = `(function(){try{
var d=document.documentElement,ls=window.localStorage;
function read(k){try{var v=JSON.parse(ls.getItem(k)||"null");return v&&v.state||{}}catch(e){return {}}}
var s=read(${JSON.stringify(STORAGE_KEYS.settings)}),u=read(${JSON.stringify(STORAGE_KEYS.ui)});
var h=new Date().getHours(),m=s.themeMode||"light";
var dark=m==="dark"||(m==="auto"&&(h>=${NIGHT_FROM_HOUR}||h<${NIGHT_UNTIL_HOUR}));
d.setAttribute("data-theme",dark?"dark":"light");
d.style.colorScheme=dark?"dark":"light";
d.setAttribute("data-sidebar",u.collapsed?"collapsed":"expanded");
if(typeof s.veil==="number")d.style.setProperty("--veil",String(s.veil));
if(typeof s.blur==="number")d.style.setProperty("--scene-blur",s.blur+"px");
}catch(e){}})();`;

import { DEFAULT_SCENE, SCENE_NAMES } from "@/config/scenes";
import { WEAK_DEVICE } from "@/lib/motion";
import { ARRIVE_KEY, SETTINGS_VERSION, STORAGE_KEYS } from "@/lib/storage";
import { NIGHT_FROM_HOUR, NIGHT_UNTIL_HOUR } from "@/lib/theme";

/**
 * Runs synchronously in <head> before first paint: applies the persisted theme and scene (data-scene, so the stylesheet hides a scene that is not the chosen one),
 * sidebar state and scene veil/blur to <html> so nothing flashes on load. It also marks <html data-arrive>
 * when /login has just sent the visitor to Google, so the app starts under the arrival veil (ArriveEffect plays
 * it; the timeout is a safety net that lifts the veil if scripts never run). On a weak device (lib/motion.ts) it also marks
 * data-arrive-lite: the arrival is then a plain fade, no zoom.
 * Keep in sync with AppStateSync, which takes over after hydration.
 */
export const BOOT_SCRIPT = `(function(){try{
var d=document.documentElement,ls=window.localStorage;
function read(k){try{var v=JSON.parse(ls.getItem(k)||"null");return v&&v.state||{}}catch(e){return {}}}
var s=read(${JSON.stringify(STORAGE_KEYS.settings)}),u=read(${JSON.stringify(STORAGE_KEYS.ui)});
var sv=0;try{sv=(JSON.parse(ls.getItem(${JSON.stringify(STORAGE_KEYS.settings)})||"null")||{}).version||0}catch(e){}
var h=new Date().getHours(),m=s.themeMode||"light";
var dark=m==="dark"||(m==="auto"&&(h>=${NIGHT_FROM_HOUR}||h<${NIGHT_UNTIL_HOUR}));
d.setAttribute("data-theme",dark?"dark":"light");
d.style.colorScheme=dark?"dark":"light";
d.setAttribute("data-scene",${JSON.stringify(SCENE_NAMES)}.indexOf(s.scene)>=0&&sv>=${SETTINGS_VERSION}?s.scene:${JSON.stringify(DEFAULT_SCENE)});
d.setAttribute("data-sidebar",u.collapsed?"collapsed":"expanded");
if(typeof s.veil==="number")d.style.setProperty("--veil",String(s.veil));
if(typeof s.blur==="number")d.style.setProperty("--scene-blur",s.blur+"px");
}catch(e){}
try{if(window.sessionStorage.getItem(${JSON.stringify(ARRIVE_KEY)})==="1"){d.setAttribute("data-arrive","1");
var n=navigator,c=n.connection;
if((n.hardwareConcurrency&&n.hardwareConcurrency<=${WEAK_DEVICE.maxCores})||(n.deviceMemory&&n.deviceMemory<=${WEAK_DEVICE.maxMemoryGb})||(c&&c.saveData===true))d.setAttribute("data-arrive-lite","");
setTimeout(function(){d.removeAttribute("data-arrive");d.removeAttribute("data-arrive-lite")},4000)}}catch(e){}
})();`;

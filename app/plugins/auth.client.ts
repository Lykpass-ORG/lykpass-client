/** Read the stored session as the app starts, so the header and the route guard agree from the first click. */
export default defineNuxtPlugin(() => { void useAuth().restore() })

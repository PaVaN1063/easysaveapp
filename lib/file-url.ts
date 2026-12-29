/** Address of a picture or video through our own server. With a name, the browser downloads it. */
export const fileUrl = (url: string, name?: string) => `/api/file?${new URLSearchParams(name ? { u: url, name } : { u: url })}`;

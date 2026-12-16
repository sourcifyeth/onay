// The host of a URL, for a message. A value that is not a URL comes back
// cut to 60 characters, so a long value cannot fill the message.
export function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url.slice(0, 60)
  }
}

// A text with each URL cut to its scheme and its host. The path or the
// query of an endpoint can hold a key, and an error of the network
// library names the whole URL. So no error text shows them.
export function hideUrls(text: string): string {
  return text.replace(/\bhttps?:\/\/[^\s"'<>)\]]+/gi, (found) => {
    // A mark at the end belongs to the sentence, not to the URL.
    const end = /[.,;:!?]+$/.exec(found)?.[0] ?? ''
    try {
      const { protocol, host, pathname, search } = new URL(found.slice(0, found.length - end.length))
      return `${protocol}//${host}${pathname.length > 1 || search ? '/…' : ''}${end}`
    } catch {
      return `a URL${end}`
    }
  })
}

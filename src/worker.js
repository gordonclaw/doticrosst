// Every request reaches this first: http and www go to https://doticrosst.com (path and query kept), the rest is ./dist.
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.hostname === "www.doticrosst.com" || (url.protocol === "http:" && url.hostname === "doticrosst.com")) {
      url.protocol = "https:"; url.hostname = "doticrosst.com";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(req);
  },
};

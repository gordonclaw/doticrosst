import test from "node:test";
import assert from "node:assert/strict";
import { scoreSite, booking, socials, bookLinks, registered } from "../tools/check-site.mjs";
const good = { phone: true, https: true, secs: 1, now: 2026 };
test("Craig's scale", () => {
  assert.equal(scoreSite({ ...good, edited: 2026 }).score, 10);
  assert.equal(scoreSite({ ...good, copyright: 2020 }).score, 1);
  assert.equal(scoreSite({ ...good, copyright: 2014, phone: false, https: false }).score, 1);
  assert.equal(scoreSite({ ...good, edited: 2023, copyright: 2026 }).score, 4); // a real edit date beats a copyright line that updates itself
  assert.equal(scoreSite({ ...good }).score, 5);
  assert.equal(booking("https://app.shedul.com/x https://ishisalon.co.uk slick.js"), "Fresha");
});
test("socials: their page, not a share button", () => {
  assert.deepEqual(socials('<a href="https://www.facebook.com/sharer/x"><a href="http://facebook.com/Hely.Hair/"><a href="//instagram.com/p/abc"><a href="https:\\/\\/www.instagram.com\\/hely_hair">'),
    { instagram: "https://www.instagram.com/hely_hair", facebook: "https://facebook.com/Hely.Hair", tiktok: null });
});
test("booking: follows book links, ignores the rest", () => {
  const h = '<a href="https://apps.kitomba.co.uk/bookings/x">Go</a><a href="https://new-system.com/shop"><span>Book now</span></a><a href="/book-online/">Book</a><a href="https://facebook.com/x">book</a><a href="https://bookshop.org.uk">Our reading</a><a href="/about">About</a>';
  assert.deepEqual(bookLinks(h, "https://www.salon.co.uk/"), { outside: ["apps.kitomba.co.uk", "new-system.com"], inside: ["https://www.salon.co.uk/book-online/"] });
  assert.equal(booking(h), "Kitomba");
});

test("finds the part of a host name that is registered", () => {
  assert.deepEqual(["www.shop.co.uk", "shop.co.uk", "book.shop.com", "indigo.scot", "someone.github.io", "tete.uk.com"].map(registered), ["shop.co.uk", "shop.co.uk", "shop.com", "indigo.scot", null, null]);
});

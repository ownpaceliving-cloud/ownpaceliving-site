/* ===== Own Pace Living site settings — edit these, nothing else needed ===== */
window.OPL_CONFIG = {
  // The "10% off your first order" pop-up. false = turned off for now (Cat, Dec 10 2026).
  welcomeOffer: false,

  // Where email signups are sent. Create a free form at https://formspree.io and paste its URL,
  // e.g. "https://formspree.io/f/abcdwxyz". Leave "" until then (signups will show an error message).
  formEndpoint: "https://script.google.com/macros/s/AKfycbzMHAT6QPnYO-Iz6KDIq56AnVmwHd1UYhKRCYqA7wueSOepKGaCZHuY_wNENSsG_CU/exec",

  // Shop backend (tools/printful-shop.gs deployed as a Google Apps Script web app). When set, the
  // photo blanket and Meowl pages show live previews and Buy buttons. Leave "" to show waitlists.
  shopEndpoint: "https://script.google.com/macros/s/AKfycbwX_-Yv911NLTd8Y6oc9HvxdvCr0a546VUQG8hzJHiIMqcvD2hQJdKxhi5dPbnITNqRIg/exec",
  // false while Stripe is in test mode: Buy buttons only show with ?shoptest=1 in the address.
  // Set to true after switching the script to the live Stripe key.
  shopLive: true,
  // true once the Meowl print file is uploaded and MEOWL_IMAGE_URL is set in the script.
  meowlReady: false,
  // true once the updated shop script (sweatshirt, mug, ornament) is deployed as a New version.
  giftsReady: false,
  // Big "Tell us what would help" voice button. true once the updated shop script (voice action)
  // is deployed. Messages are emailed to NOTIFY_EMAIL (script property) or the script owner.
  voiceReady: false,

  // Amazon Associates tracking ID (looks like "ownpaceliving-20"). Paste it once approved and every
  // "See options on Amazon" button in the guides starts earning. Leave "" until then.
  amazonTag: "ownpaceliving-20",

  // Zazzle Ambassador ID (free to join at zazzle.com, Ambassador Center). Every Zazzle button on the
  // Christmas sweater page then pays 15% of the sale. Leave "" until then.
  zazzleId: "238132343619371156",

  // Affiliate links for each quiz result, pasted in once you are approved by each program.
  // Leave "" to show the "comparison coming soon" email offer instead of a button.
  affiliateLinks: {
    mobile_gps: "",
    home_fall: "",
    home_basic: "",
    smartwatch: ""
  }
};

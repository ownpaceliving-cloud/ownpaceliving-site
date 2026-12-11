/* ===== Own Pace Living site settings — edit these, nothing else needed ===== */
window.OPL_CONFIG = {
  // Where email signups are sent. Create a free form at https://formspree.io and paste its URL,
  // e.g. "https://formspree.io/f/abcdwxyz". Leave "" until then (signups will show an error message).
  formEndpoint: "https://script.google.com/macros/s/AKfycbzMHAT6QPnYO-Iz6KDIq56AnVmwHd1UYhKRCYqA7wueSOepKGaCZHuY_wNENSsG_CU/exec",

  // Shop backend (tools/printful-shop.gs deployed as a Google Apps Script web app). When set, the
  // photo blanket and Meowl pages show live previews and Buy buttons. Leave "" to show waitlists.
  shopEndpoint: "",

  // Amazon Associates tracking ID (looks like "ownpaceliving-20"). Paste it once approved and every
  // "See options on Amazon" button in the guides starts earning. Leave "" until then.
  amazonTag: "",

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

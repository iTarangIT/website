export const siteConfig = {
  name: "iTarang Technologies",
  tagline: "Every Battery. From First Charge to Last.",
  description:
    "We finance, track, maintain, and recycle EV batteries across India. Drivers get affordable EMIs. Lenders get visibility. Nothing falls through the cracks.",
  url: "https://www.itarang.com",
  storeUrl: "https://firebrick-cassowary-579804.hostingersite.com/",
  // Where /loanonupi sends people after their details are saved. While this is
  // empty they see a thank-you message instead.
  connectRedirectUrl:
    "https://consumer-credit.bharatpe.in/creditHome.html?utm_campaign=BPCreditLine&utm_partner=itarang_CL&utm_content=B0-1234&utm_medium=WA_Notification&journey_type=2" as string,
  email: "care@itarang.com",
  supportEmail: "care@itarang.com",
  phone: "+91-8076841497",
  whatsapp: "+91-8796339460",
  address: "Unitech Business Zone, Sector 50, Gurugram, Haryana",
  hours: "Mon-Fri 9am-6pm",
  social: {
    facebook: "https://www.facebook.com/itarang",
    instagram: "https://www.instagram.com/itarangtechnologies",
    twitter: "https://x.com/iTarangOfficial",
    linkedin: "https://www.linkedin.com/company/itarang",
  },
  legal: {
    cin: "",
    dpiit: "DPIIT Recognised Startup",
  },
} as const;

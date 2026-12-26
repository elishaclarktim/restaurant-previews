/* city-news.js: big news pins standing in the middle of cities.
   Each city gets a large, shiny pin with a building on its head.
   - Over a city, it stands up straight and gently bobs above its shadow.
   - On the round globe (zoomed far out), it's stuck into the Earth like a pin in a ball: its needle
     points straight out of the ground, so as the globe turns, you see it from the side, leaning out
     past the edge of the Earth. From straight above you look down onto its head.
   - It's biggest on the globe and shrinks as you zoom in, down to a normal size over the city.
   Tap a pin and a window comes out of it with that city's latest headlines. Tap a headline to
   open a short summary of the story (and a link to read all of it). While the window is open,
   it checks for new stories by itself every few minutes; new ones show up with a "NEW" tag.

   Headlines come from the local TV stations' own news feeds (see "feeds" below), read through
   rss2json.com, which lets a web page read a news feed. If none of them load (offline, or the
   service is down), the window shows links to the city's local news sites instead.

   To add a city, add it to NEWS_CITIES below. */
(() => {
  const NEWS_CITIES = [
    {
      name: 'Norfolk',
      state: 'VA',
      lat: 36.8508,
      lng: -76.2859,
      // the stations' news feeds. A feed that covers the whole area only adds stories that mention the city.
      feeds: [
        { name: 'WAVY 10', url: 'https://www.wavy.com/news/local-news/norfolk/feed/' },
        { name: 'WTKR 3', url: 'https://www.wtkr.com/news/local-news.rss', onlyStoriesAbout: 'Norfolk' },
        { name: '13News Now', url: 'https://www.13newsnow.com/feeds/syndication/rss/news/local', onlyStoriesAbout: 'Norfolk' }
      ],
      localSites: [
        { name: 'WAVY 10', url: 'https://www.wavy.com/news/local-news/norfolk/' },
        { name: '13News Now', url: 'https://www.13newsnow.com/' },
        { name: 'WTKR 3', url: 'https://www.wtkr.com/' },
        { name: 'The Virginian-Pilot', url: 'https://www.pilotonline.com/' }
      ]
    },
    {
      name: 'Richmond',
      state: 'VA',
      lat: 37.5407,
      lng: -77.4360,
      feeds: [
        { name: '8News', url: 'https://www.wric.com/news/local-news/richmond/feed/' },
        { name: 'CBS 6', url: 'https://www.wtvr.com/news/local-news.rss' }
      ],
      localSites: [
        { name: 'CBS 6', url: 'https://www.wtvr.com/' },
        { name: 'NBC12', url: 'https://www.nbc12.com/' },
        { name: '8News', url: 'https://www.wric.com/' },
        { name: 'Richmond Times-Dispatch', url: 'https://richmond.com/' }
      ]
    },
    {
      name: 'Miami',
      state: 'FL',
      lat: 25.7617,
      lng: -80.1918,
      feeds: [
        { name: '7News', url: 'https://wsvn.com/news/local/feed/' },
        { name: 'Local 10', url: 'https://www.local10.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml' }
      ],
      localSites: [
        { name: '7News', url: 'https://wsvn.com/' },
        { name: 'Local 10', url: 'https://www.local10.com/' },
        { name: 'NBC 6', url: 'https://www.nbcmiami.com/' },
        { name: 'Miami Herald', url: 'https://www.miamiherald.com/' }
      ]
    },
    {
      name: 'Orlando',
      state: 'FL',
      lat: 28.5384,
      lng: -81.3789,
      feeds: [
        { name: 'News 6', url: 'https://www.clickorlando.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml' },
        { name: 'WESH 2', url: 'https://www.wesh.com/topstories-rss', onlyStoriesAbout: 'Orlando' }
      ],
      localSites: [
        { name: 'News 6', url: 'https://www.clickorlando.com/' },
        { name: 'WESH 2', url: 'https://www.wesh.com/' },
        { name: 'WFTV 9', url: 'https://www.wftv.com/' },
        { name: 'Orlando Sentinel', url: 'https://www.orlandosentinel.com/' }
      ]
    },
    {
      name: 'Tampa',
      state: 'FL',
      lat: 27.9506,
      lng: -82.4572,
      feeds: [
        { name: 'WFLA 8', url: 'https://www.wfla.com/news/local-news/feed/' },
        { name: '10 Tampa Bay', url: 'https://www.wtsp.com/feeds/syndication/rss/news/local' }
      ],
      localSites: [
        { name: 'WFLA 8', url: 'https://www.wfla.com/' },
        { name: '10 Tampa Bay', url: 'https://www.wtsp.com/' },
        { name: 'FOX 13', url: 'https://www.fox13news.com/' },
        { name: 'Tampa Bay Times', url: 'https://www.tampabay.com/' }
      ]
    },
    {
      name: 'Jacksonville',
      state: 'FL',
      lat: 30.3322,
      lng: -81.6557,
      feeds: [
        { name: 'News4JAX', url: 'https://www.news4jax.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml' },
        { name: 'First Coast News', url: 'https://www.firstcoastnews.com/feeds/syndication/rss/news/local' }
      ],
      localSites: [
        { name: 'News4JAX', url: 'https://www.news4jax.com/' },
        { name: 'First Coast News', url: 'https://www.firstcoastnews.com/' },
        { name: 'Action News Jax', url: 'https://www.actionnewsjax.com/' },
        { name: 'Florida Times-Union', url: 'https://www.jacksonville.com/' }
      ]
    },
    {
      // the whole island chain, so the pin stands in the middle of it (Marathon) with its own name
      name: 'Florida Keys',
      header: 'Florida Keys, FL',
      lat: 24.7136,
      lng: -81.0904,
      feeds: [
        { name: 'Keys Weekly', url: 'https://www.keysweekly.com/feed/' },
        { name: 'Key West Citizen', url: 'https://www.keysnews.com/search/?f=rss&t=article&c=news&l=50&s=start_time&sd=desc' }
      ],
      localSites: [
        { name: 'Keys Weekly', url: 'https://keysweekly.com/' },
        { name: 'Key West Citizen', url: 'https://www.keysnews.com/' },
        { name: 'Florida Keys Keynoter', url: 'https://www.flkeysnews.com/' }
      ]
    },
    {
      name: "Virginia Beach",
      state: "VA",
      lat: 36.8529,
      lng: -75.978,
      feeds: [
        { name: "WAVY 10", url: "https://www.wavy.com/news/local-news/virginia-beach/feed/" },
        { name: "13News Now", url: "https://www.13newsnow.com/feeds/syndication/rss/news/local", onlyStoriesAbout: "Virginia Beach" }
      ],
      localSites: [
        { name: "WAVY 10", url: "https://www.wavy.com/" },
        { name: "13News Now", url: "https://www.13newsnow.com/" },
        { name: "WTKR 3", url: "https://www.wtkr.com/" },
        { name: "The Virginian-Pilot", url: "https://www.pilotonline.com/" }
      ]
    },
    {
      name: "Chesapeake",
      state: "VA",
      // Great Bridge: Chesapeake's City Hall and historic center (well away from Norfolk)
      lat: 36.7190,
      lng: -76.2420,
      feeds: [
        { name: "WAVY 10", url: "https://www.wavy.com/news/local-news/chesapeake/feed/" },
        { name: "13News Now", url: "https://www.13newsnow.com/feeds/syndication/rss/news/local", onlyStoriesAbout: "Chesapeake" }
      ],
      localSites: [
        { name: "WAVY 10", url: "https://www.wavy.com/" },
        { name: "13News Now", url: "https://www.13newsnow.com/" },
        { name: "WTKR 3", url: "https://www.wtkr.com/" },
        { name: "The Virginian-Pilot", url: "https://www.pilotonline.com/" }
      ]
    },
    {
      name: "Arlington",
      state: "VA",
      lat: 38.8816,
      lng: -77.091,
      feeds: [
        { name: "ARLnow", url: "https://www.arlnow.com/feed/" },
        { name: "WTOP", url: "https://wtop.com/local/virginia/feed/", onlyStoriesAbout: "Arlington" }
      ],
      localSites: [
        { name: "ARLnow", url: "https://www.arlnow.com/" },
        { name: "WTOP", url: "https://wtop.com/" },
        { name: "NBC4 Washington", url: "https://www.nbcwashington.com/" },
        { name: "FOX 5 DC", url: "https://www.fox5dc.com/" }
      ]
    },
    {
      name: "Newport News",
      state: "VA",
      lat: 37.0871,
      lng: -76.473,
      feeds: [
        { name: "WAVY 10", url: "https://www.wavy.com/news/local-news/newport-news/feed/" },
        { name: "13News Now", url: "https://www.13newsnow.com/feeds/syndication/rss/news/local", onlyStoriesAbout: "Newport News" }
      ],
      localSites: [
        { name: "WAVY 10", url: "https://www.wavy.com/" },
        { name: "13News Now", url: "https://www.13newsnow.com/" },
        { name: "WTKR 3", url: "https://www.wtkr.com/" },
        { name: "Daily Press", url: "https://www.dailypress.com/" }
      ]
    },
    {
      name: "Alexandria",
      state: "VA",
      lat: 38.8048,
      lng: -77.0469,
      feeds: [
        { name: "ALXnow", url: "https://www.alxnow.com/feed/" },
        { name: "WTOP", url: "https://wtop.com/local/virginia/feed/", onlyStoriesAbout: "Alexandria" }
      ],
      localSites: [
        { name: "ALXnow", url: "https://www.alxnow.com/" },
        { name: "WTOP", url: "https://wtop.com/" },
        { name: "Alexandria Gazette", url: "https://www.alexandriagazette.com/" },
        { name: "NBC4 Washington", url: "https://www.nbcwashington.com/" }
      ]
    },
    {
      name: "Hampton",
      state: "VA",
      lat: 37.0299,
      lng: -76.3452,
      feeds: [
        { name: "WAVY 10", url: "https://www.wavy.com/news/local-news/hampton/feed/" },
        { name: "13News Now", url: "https://www.13newsnow.com/feeds/syndication/rss/news/local", onlyStoriesAbout: "Hampton" }
      ],
      localSites: [
        { name: "WAVY 10", url: "https://www.wavy.com/" },
        { name: "13News Now", url: "https://www.13newsnow.com/" },
        { name: "WTKR 3", url: "https://www.wtkr.com/" },
        { name: "Daily Press", url: "https://www.dailypress.com/" }
      ]
    },
    {
      name: "Roanoke",
      state: "VA",
      lat: 37.271,
      lng: -79.9414,
      feeds: [
        { name: "WSLS 10", url: "https://www.wsls.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml" },
        { name: "WDBJ7", url: "https://www.wdbj7.com/arc/outboundfeeds/rss/?outputType=xml", onlyStoriesAbout: "Roanoke" }
      ],
      localSites: [
        { name: "WSLS 10", url: "https://www.wsls.com/" },
        { name: "WDBJ7", url: "https://www.wdbj7.com/" },
        { name: "WFXR", url: "https://www.wfxrtv.com/" },
        { name: "The Roanoke Times", url: "https://roanoke.com/" }
      ]
    },
    {
      name: "Portsmouth",
      state: "VA",
      // Churchland, on Portsmouth's west side (Olde Towne sits right across the river from downtown Norfolk)
      lat: 36.8640,
      lng: -76.4015,
      feeds: [
        { name: "WAVY 10", url: "https://www.wavy.com/news/local-news/portsmouth/feed/" },
        { name: "13News Now", url: "https://www.13newsnow.com/feeds/syndication/rss/news/local", onlyStoriesAbout: "Portsmouth" }
      ],
      localSites: [
        { name: "WAVY 10", url: "https://www.wavy.com/" },
        { name: "13News Now", url: "https://www.13newsnow.com/" },
        { name: "WTKR 3", url: "https://www.wtkr.com/" },
        { name: "The Virginian-Pilot", url: "https://www.pilotonline.com/" }
      ]
    },
    {
      name: "Suffolk",
      state: "VA",
      lat: 36.7282,
      lng: -76.5836,
      feeds: [
        { name: "WAVY 10", url: "https://www.wavy.com/news/local-news/suffolk/feed/" },
        { name: "13News Now", url: "https://www.13newsnow.com/feeds/syndication/rss/news/local", onlyStoriesAbout: "Suffolk" }
      ],
      localSites: [
        { name: "WAVY 10", url: "https://www.wavy.com/" },
        { name: "13News Now", url: "https://www.13newsnow.com/" },
        { name: "Suffolk News-Herald", url: "https://www.suffolknewsherald.com/" },
        { name: "WTKR 3", url: "https://www.wtkr.com/" }
      ]
    },
    {
      name: "Lynchburg",
      state: "VA",
      lat: 37.4138,
      lng: -79.1422,
      feeds: [
        { name: "WSET 13", url: "https://wset.com/news/local.rss", onlyStoriesAbout: "Lynchburg" },
        { name: "WFXR", url: "https://www.wfxrtv.com/news/local-news/feed/", onlyStoriesAbout: "Lynchburg" }
      ],
      localSites: [
        { name: "WSET 13", url: "https://wset.com/" },
        { name: "WFXR", url: "https://www.wfxrtv.com/" },
        { name: "WSLS 10", url: "https://www.wsls.com/" },
        { name: "The News & Advance", url: "https://newsadvance.com/" }
      ]
    },
    {
      name: "Fort Lauderdale",
      state: "FL",
      lat: 26.1224,
      lng: -80.1373,
      feeds: [
        { name: "Local 10", url: "https://www.local10.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml", onlyStoriesAbout: "Fort Lauderdale" },
        { name: "7News", url: "https://wsvn.com/news/local/feed/", onlyStoriesAbout: "Broward" }
      ],
      localSites: [
        { name: "Local 10", url: "https://www.local10.com/" },
        { name: "7News", url: "https://wsvn.com/" },
        { name: "NBC 6", url: "https://www.nbcmiami.com/" },
        { name: "South Florida Sun Sentinel", url: "https://www.sun-sentinel.com/" }
      ]
    },
    {
      name: "St. Petersburg",
      state: "FL",
      lat: 27.7676,
      lng: -82.6403,
      feeds: [
        { name: "WFLA 8", url: "https://www.wfla.com/news/pinellas-county/feed/", onlyStoriesAbout: "St. Pete" },
        { name: "10 Tampa Bay", url: "https://www.wtsp.com/feeds/syndication/rss/news/local", onlyStoriesAbout: "St. Pete" }
      ],
      localSites: [
        { name: "WFLA 8", url: "https://www.wfla.com/" },
        { name: "10 Tampa Bay", url: "https://www.wtsp.com/" },
        { name: "FOX 13", url: "https://www.fox13news.com/" },
        { name: "Tampa Bay Times", url: "https://www.tampabay.com/" }
      ]
    },
    {
      name: "Tallahassee",
      state: "FL",
      lat: 30.4383,
      lng: -84.2807,
      feeds: [
        { name: "WTXL 27", url: "https://www.wtxl.com/news/local-news.rss" },
        { name: "WCTV", url: "https://www.wctv.tv/arc/outboundfeeds/rss/?outputType=xml", onlyStoriesAbout: "Tallahassee" }
      ],
      localSites: [
        { name: "WTXL 27", url: "https://www.wtxl.com/" },
        { name: "WCTV", url: "https://www.wctv.tv/" },
        { name: "Tallahassee Democrat", url: "https://www.tallahassee.com/" },
        { name: "WTXL ABC 27", url: "https://www.wtxl.com/news" }
      ]
    },
    {
      name: "Panama City",
      state: "FL",
      lat: 30.1588,
      lng: -85.6602,
      feeds: [
        { name: "WJHG", url: "https://www.wjhg.com/arc/outboundfeeds/rss/?outputType=xml" },
        { name: "WMBB", url: "https://www.mypanhandle.com/news/local-news/bay-county/feed/" }
      ],
      localSites: [
        { name: "WJHG", url: "https://www.wjhg.com/" },
        { name: "WMBB", url: "https://www.mypanhandle.com/" },
        { name: "Panama City News Herald", url: "https://www.newsherald.com/" },
        { name: "Visit Panama City Beach", url: "https://www.visitpanamacitybeach.com/" }
      ]
    },
    {
      name: "Gainesville",
      state: "FL",
      lat: 29.6516,
      lng: -82.3248,
      feeds: [
        { name: "WCJB", url: "https://www.wcjb.com/arc/outboundfeeds/rss/?outputType=xml" }
      ],
      localSites: [
        { name: "WCJB TV20", url: "https://www.wcjb.com/" },
        { name: "The Gainesville Sun", url: "https://www.gainesville.com/" },
        { name: "WUFT", url: "https://www.wuft.org/" },
        { name: "Mainstreet Daily News", url: "https://www.mainstreetdailynews.com/" }
      ]
    },
    {
      name: "Pensacola",
      state: "FL",
      lat: 30.4213,
      lng: -87.2169,
      feeds: [
        { name: "WEAR", url: "https://weartv.com/news/local.rss" },
        { name: "NorthEscambia.com", url: "https://www.northescambia.com/feed" },
        { name: "WKRG", url: "https://www.wkrg.com/feed/", onlyStoriesAbout: "Pensacola" }
      ],
      localSites: [
        { name: "WEAR ABC 3", url: "https://weartv.com/" },
        { name: "Pensacola News Journal", url: "https://www.pnj.com/" },
        { name: "WKRG", url: "https://www.wkrg.com/" },
        { name: "Visit Pensacola", url: "https://www.visitpensacola.com/" }
      ]
    },
    {
      name: "Fort Myers",
      state: "FL",
      lat: 26.6406,
      lng: -81.8723,
      feeds: [
        { name: "Gulf Coast News", url: "https://www.gulfcoastnewsnow.com/topstories-rss" }
      ],
      localSites: [
        { name: "Gulf Coast News", url: "https://www.gulfcoastnewsnow.com/" },
        { name: "WINK News", url: "https://www.winknews.com/" },
        { name: "Fox 4", url: "https://www.fox4now.com/" },
        { name: "The News-Press", url: "https://www.news-press.com/" }
      ]
    },
    {
      name: "Naples",
      state: "FL",
      lat: 26.142,
      lng: -81.7948,
      feeds: [
        { name: "Gulf Coast News", url: "https://www.gulfcoastnewsnow.com/topstories-rss", onlyStoriesAbout: "Naples" }
      ],
      localSites: [
        { name: "Gulf Coast News", url: "https://www.gulfcoastnewsnow.com/" },
        { name: "Naples Daily News", url: "https://www.naplesnews.com/" },
        { name: "WINK News", url: "https://www.winknews.com/" },
        { name: "Fox 4", url: "https://www.fox4now.com/" }
      ]
    },
    {
      name: "Destin",
      state: "FL",
      lat: 30.3935,
      lng: -86.4958,
      feeds: [
        { name: "WMBB", url: "https://www.mypanhandle.com/news/local-news/okaloosa-county/feed/" },
        { name: "WEAR", url: "https://weartv.com/news/local.rss", onlyStoriesAbout: "Destin" }
      ],
      localSites: [
        { name: "WMBB", url: "https://www.mypanhandle.com/" },
        { name: "WEAR ABC 3", url: "https://weartv.com/" },
        { name: "Northwest Florida Daily News", url: "https://www.nwfdailynews.com/" },
        { name: "Destin Log", url: "https://www.thedestinlog.com/" }
      ]
    }
  ];

  /* Famous landmarks around the world, with the same kind of pin. Pins isn't open there yet:
     tapping one opens a window with the landmark's name and where it is, and says so.
     To add one, add its name, where it is, and its spot (lat, lng). */
  const LANDMARKS = [
    { name: 'Eiffel Tower', where: 'Paris, France', lat: 48.8584, lng: 2.2945 },
    { name: 'Big Ben', where: 'London, England', lat: 51.5007, lng: -0.1246 },
    { name: 'Colosseum', where: 'Rome, Italy', lat: 41.8902, lng: 12.4922 },
    { name: 'Statue of Liberty', where: 'New York, NY', lat: 40.6892, lng: -74.0445 },
    { name: 'Golden Gate Bridge', where: 'San Francisco, CA', lat: 37.8199, lng: -122.4783 },
    { name: 'Hollywood Sign', where: 'Los Angeles, CA', lat: 34.1341, lng: -118.3215 },
    { name: 'Las Vegas Strip', where: 'Las Vegas, NV', lat: 36.1147, lng: -115.1728 },
    { name: 'Grand Canyon', where: 'Grand Canyon, AZ', lat: 36.1069, lng: -112.1129 },
    { name: 'Space Needle', where: 'Seattle, WA', lat: 47.6205, lng: -122.3493 },
    { name: 'Mount Rushmore', where: 'Keystone, SD', lat: 43.8791, lng: -103.4591 },
    { name: 'The Alamo', where: 'San Antonio, TX', lat: 29.4260, lng: -98.4861 },
    { name: 'French Quarter', where: 'New Orleans, LA', lat: 29.9584, lng: -90.0644 },
    { name: 'Gateway Arch', where: 'St. Louis, MO', lat: 38.6247, lng: -90.1848 },
    { name: 'Cloud Gate', where: 'Chicago, IL', lat: 41.8827, lng: -87.6233 },
    { name: 'Christ the Redeemer', where: 'Rio de Janeiro, Brazil', lat: -22.9519, lng: -43.2105 },
    { name: 'Machu Picchu', where: 'Cusco Region, Peru', lat: -13.1631, lng: -72.5450 },
    { name: 'Chichén Itzá', where: 'Yucatán, Mexico', lat: 20.6843, lng: -88.5678 },
    { name: 'Pyramids of Giza', where: 'Giza, Egypt', lat: 29.9792, lng: 31.1342 },
    { name: 'Taj Mahal', where: 'Agra, India', lat: 27.1751, lng: 78.0421 },
    { name: 'Great Wall of China', where: 'Mutianyu, China', lat: 40.4319, lng: 116.5704 },
    { name: 'Mount Fuji', where: 'Shizuoka, Japan', lat: 35.3606, lng: 138.7274 },
    { name: 'Burj Khalifa', where: 'Dubai, UAE', lat: 25.1972, lng: 55.2744 },
    { name: 'Sydney Opera House', where: 'Sydney, Australia', lat: -33.8568, lng: 151.2153 },
    { name: 'Table Mountain', where: 'Cape Town, South Africa', lat: -33.9628, lng: 18.4098 }
  ];
  const NO_ACCESS_TITLE = 'You do not have access to Pins in this region';
  const EARLY_ACCESS_NOTE = 'Access is rolling out one region at a time. Early access members will be the ' +
    'first to get access to the whole world, starting in early 2027.';

  const HOW_MANY_HEADLINES = 15;
  const NEWS_FROM_LAST_DAYS = 7;
  const UPDATE_EVERY_MINUTES = 5;     // while a window is open, it checks for new stories this often
  const UPDATED_TIME_EVERY_MS = 30 * 1000; // "updated 3 min ago" is kept up to date this often
  const LONGEST_SUMMARY = 320;        // characters: longer summaries are cut short at a word

  // the pin's size, in pixels, at normal size
  const HEAD_SIZE = 58;                 // the round head
  const NEEDLE_LENGTH = 30;             // the needle under it
  const HEAD_OVER_NEEDLE = 3;           // the head covers the top of the needle by this much
  const LABEL_GAP = 8;                  // between the head and the name above it

  // on the round globe, the pin is small and pin-shaped: a little ball on a long, thin needle
  const GLOBE_HEAD_SIZE = 12;
  const GLOBE_NEEDLE_LENGTH = 26;
  const GLOBE_NEEDLE_WIDTH = 1.6;

  // over a city it's the big pin; it grows from this share of normal size to the next as you zoom in
  // (map-engine zoom: about 1 = the whole globe, 15 = a neighborhood)
  const SMALL_CITY_ZOOM = 6.5;
  const SIZE_FAR_FROM_THE_CITY = 0.6;
  const CITY_ZOOM = 12;
  const SIZE_IN_THE_CITY = 0.9;
  const NEEDLE_WIDTH = 5;

  // heads closer than this many pixels apart are pushed apart, so the pins splay out instead of overlapping
  const HEAD_GAP = 2;

  // the light comes from the top left, so a pin stuck in the globe casts its shadow toward the bottom right
  const SHADOW_DIRECTION_X = 0.8;
  const SHADOW_DIRECTION_Y = 0.6;
  const SHADOW_LENGTH = 0.55;           // as a share of the pin's length
  const SHADOW_DARKNESS = 0.45;

  // a pin this far off the screen isn't drawn
  const OFF_SCREEN_MARGIN = 250;        // pixels

  // between these zooms the pin turns from "stuck into the globe" to "standing up over the city"
  // (the globe flattens into a flat map at about map-engine zoom 6)
  const STUCK_IN_GLOBE_UNTIL_ZOOM = 4.5;
  const STANDING_UP_FROM_ZOOM = 6.5;

  // Going around the back of the globe, the Earth covers the pin: first its dent and needle, while its
  // head still sticks out past the edge, then all of it. A pin this far behind the edge (in "facing you",
  // see directionOutOfTheGlobe) is left out altogether.
  const FAR_AROUND_THE_BACK = -0.35;
  const COVER_REACH = 200;              // pixels: how far around the pin the Earth's cover reaches (matches .np-cover)

  // every pin's icon: a building, for "this place". (A city's pin opens that area's local news.)
  const PLACE_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10M2.5 10L12 3l9.5 7z"/></svg>';
  const LOCK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const CLOSE_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M6 6l12 12M18 6L6 18"/></svg>';

  // the widen icon, the same one a profile card has
  const GROW_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';

  let pinsMap = null;
  let newsWindow = null;
  let openCity = null;                 // the city (or place) whose window is open
  let openCityName = null;
  const savedNews = new Map(); // city name → { headlines, savedAt }

  // the map is made by app.js; wait until it's there
  function waitForMap() {
    const box = document.getElementById('map');
    if (box && box.pinsMap) {
      pinsMap = box.pinsMap;
      start();
      return;
    }
    setTimeout(waitForMap, 100);
  }

  function start() {
    makePinLayer();
    makeNewsWindow();
    for (const city of NEWS_CITIES) {
      addNewsPin(city);
    }
    for (const landmark of LANDMARKS) {
      addNewsPin({ ...landmark, isLandmark: true });
    }
    // The pins move, turn and grow with the map: redraw them every time the map draws a frame.
    pinsMap.gl.on('render', () => {
      redrawPins();
      keepWindowOnPin();
    });
    // you drag (or pinch) the map: the window rides along with its pin from here on
    pinsMap.gl.on('movestart', event => {
      const movedByYou = Boolean(event.originalEvent);
      if (movedByYou && !stuckToPin) {
        stickToPin();
      }
    });
    redrawPins();
    // only one window at a time: opening someone's profile closes the news
    document.addEventListener('pins:profile-opened', () => closeNews());
  }

  /* ---------- the pins ---------- */

  /* The pins have their own layer over the map, and are placed on it to the exact fraction of a pixel
     every time the map draws. (The map's own markers jump to whole pixels, which made the pins shake
     against the turning globe.) The layer lets taps through to the map; only the pins' heads and
     names can be tapped. */
  let pinLayer = null;

  function makePinLayer() {
    pinLayer = document.createElement('div');
    pinLayer.className = 'news-pin-layer';
    pinsMap.gl.getContainer().appendChild(pinLayer);
  }

  const newsPins = []; // { city, parts } for each pin on the map

  // a news pin for a city, or the same kind of pin for a landmark (city.isLandmark)
  function addNewsPin(city) {
    // the pin shows just the city's name (Norfolk, Miami, Florida Keys...)
    const pinName = city.label || city.name;
    // Everything is drawn from the spot where the needle goes into the ground,
    // so the pin can lean any way. The pieces are moved into place by drawPin below.
    const pinHtml =
      `<div class="news-pin${city.isLandmark ? ' landmark-pin' : ''}" data-city="${city.name}" role="button" tabindex="0" aria-label="${pinName}" title="${pinName}">` +
        '<span class="np-cover">' +
          '<span class="np-shadow"></span>' +
          '<span class="np-cast"><span class="np-cast-needle"></span><span class="np-cast-head"></span></span>' +
          '<span class="np-dent"></span>' +
          '<span class="np-floater">' +
            '<span class="np-needle"></span>' +
            `<span class="np-head">${PLACE_ICON}</span>` +
            `<span class="np-label">${pinName}</span>` +
          '</span>' +
        '</span>' +
      '</div>';
    const holder = document.createElement('div');
    holder.innerHTML = pinHtml;
    const pinElement = holder.firstElementChild;
    pinLayer.appendChild(pinElement);
    const head = pinElement.querySelector('.np-head');

    // a tap on the pin belongs to the pin, not to the map underneath
    for (const eventName of ['mousedown', 'touchstart', 'dblclick']) {
      pinElement.addEventListener(eventName, event => event.stopPropagation());
    }
    pinElement.addEventListener('click', event => {
      event.stopPropagation();
      openPin(city, head);
    });

    // the Enter key opens it too
    pinElement.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        openPin(city, head);
      }
    });

    newsPins.push({
      city,
      parts: {
        pin: pinElement,
        cover: pinElement.querySelector('.np-cover'),
        shadow: pinElement.querySelector('.np-shadow'),
        cast: pinElement.querySelector('.np-cast'),
        castNeedle: pinElement.querySelector('.np-cast-needle'),
        castHead: pinElement.querySelector('.np-cast-head'),
        dent: pinElement.querySelector('.np-dent'),
        icon: pinElement.querySelector('.np-head svg'),
        floater: pinElement.querySelector('.np-floater'),
        needle: pinElement.querySelector('.np-needle'),
        head: pinElement.querySelector('.np-head'),
        label: pinElement.querySelector('.np-label')
      }
    });
  }

  // Every city and place pin opens its small window first, the way a profile does: at the top
  // middle of the screen, pointing down at the pin. A city with its own big page (Norfolk, see
  // city-page.js) has a widen button there that opens the big page.
  function openPin(city, pinHead) {
    // The welcome screen (nobody signed up yet): on a computer, a small window says where the
    // place is (nothing more until you sign up); on a phone, the pin only wiggles.
    if (!someoneIsSignedIn()) {
      const onAComputer = innerWidth >= COMPUTER_WIDTH;
      if (onAComputer) {
        openNews(city, pinHead, false, true);
      } else {
        wigglePin(pinHead);
      }
      return;
    }
    openNews(city, pinHead);
  }

  const COMPUTER_WIDTH = 800;          // screens at least this wide count as a computer (like app.js)

  // the full names of the states, for saying where a city is
  const STATE_NAMES = { VA: 'Virginia', FL: 'Florida' };

  // true once someone is signed in: the app keeps your account in this browser under 'pins.v1'
  // (see KEY in app.js), and a signed-in app has "me" in it
  function someoneIsSignedIn() {
    try {
      const saved = JSON.parse(localStorage.getItem('pins.v1'));
      return Boolean(saved && saved.me);
    } catch (problem) {
      return false;
    }
  }

  // a little wiggle on the pin's head (the "rotate" part, so it adds to how the pin is drawn)
  function wigglePin(pinHead) {
    if (!pinHead.animate) {
      return;
    }
    pinHead.animate(
      [
        { rotate: '0deg' },
        { rotate: '-14deg' },
        { rotate: '11deg' },
        { rotate: '-7deg' },
        { rotate: '4deg' },
        { rotate: '0deg' }
      ],
      { duration: 450, easing: 'ease-out' }
    );
  }

  // true when a city has its own big page (city-page.js)
  function hasBigPage(city) {
    const cityPage = window.PinsCityPage;
    return Boolean(!city.isLandmark && cityPage && cityPage.hasPage(city));
  }

  /* ---------- drawing the pins ---------- */

  function redrawPins() {
    // the globe's outline on the screen, for pins going around the back of it
    const globe = pinsMap.gl.getZoom() < STANDING_UP_FROM_ZOOM ? globeOutline() : null;
    // first work out where every pin would be, then splay out any that overlap,
    // then keep the names from covering each other, then draw them
    const shapes = newsPins.map(newsPin => pinShape(newsPin, globe));
    splayOverlappingPins(shapes);
    hideOverlappingNames(newsPins, shapes);
    newsPins.forEach((newsPin, index) => drawPin(newsPin, shapes[index], globe));
  }

  /* The round globe's outline on the screen: its middle, and its radius in pixels.
     Going out from the middle of the screen across the ground, each step lands farther out on the
     screen, until the ground starts curving away around the back and the steps come back in.
     The farthest out they get is the edge of the globe. "edgeFacing" is how much the ground at the
     edge faces you (see directionOutOfTheGlobe): ground facing you less than that is around the back. */
  function globeOutline() {
    const map = pinsMap.gl;
    const center = map.getCenter();
    const middle = map.project(center);
    const towardScreenRight = map.getBearing() + 90;

    const pixelsOut = degreesAway => {
      const spot = pointAround(center.lat, center.lng, towardScreenRight, degreesAway);
      const onScreen = map.project(spot);
      return Math.hypot(onScreen.x - middle.x, onScreen.y - middle.y);
    };

    // narrow down where the steps are farthest out (it's between 1 and 100 degrees around)
    let near = 1;
    let far = 100;
    const ROUNDS = 28;
    for (let round = 0; round < ROUNDS; round++) {
      const firstThird = near + (far - near) / 3;
      const secondThird = far - (far - near) / 3;
      if (pixelsOut(firstThird) < pixelsOut(secondThird)) {
        near = firstThird;
      } else {
        far = secondThird;
      }
    }
    const edgeDegrees = (near + far) / 2;
    return {
      x: middle.x,
      y: middle.y,
      radius: pixelsOut(edgeDegrees),
      edgeFacing: Math.cos(edgeDegrees * Math.PI / 180)
    };
  }

  // the place you reach going this many degrees around the Earth from a place, in a compass direction
  function pointAround(lat, lng, compassDegrees, degreesAway) {
    const toRadians = Math.PI / 180;
    const startLat = lat * toRadians;
    const startLng = lng * toRadians;
    const direction = compassDegrees * toRadians;
    const distance = degreesAway * toRadians;
    const endLat = Math.asin(Math.sin(startLat) * Math.cos(distance) +
      Math.cos(startLat) * Math.sin(distance) * Math.cos(direction));
    const endLng = startLng + Math.atan2(Math.sin(direction) * Math.sin(distance) * Math.cos(startLat),
      Math.cos(distance) - Math.sin(startLat) * Math.sin(endLat));
    return [endLng / toRadians, endLat / toRadians];
  }

  // a number that goes smoothly from 0 (at "from" and below) to 1 (at "to" and above)
  function smoothStep(value, from, to) {
    const share = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return share * share * (3 - 2 * share);
  }

  // part of the way from one number to another (share: 0 = from, 1 = to)
  function blend(from, to, share) {
    return from + (to - from) * share;
  }

  // how big the standing pin is at a zoom: smaller farther out, normal size in the city
  function citySizeAt(zoom) {
    const share = Math.max(0, Math.min(1, (zoom - SMALL_CITY_ZOOM) / (CITY_ZOOM - SMALL_CITY_ZOOM)));
    return blend(SIZE_FAR_FROM_THE_CITY, SIZE_IN_THE_CITY, share);
  }

  /* Where one pin goes on the screen: the spot where it goes into the ground, and where its head is
     from there (in pixels), plus its sizes. */
  function pinShape(newsPin, globe) {
    const map = pinsMap.gl;
    const zoom = map.getZoom();

    // 0 = stuck into the globe, 1 = standing up over the city, in between while zooming
    const standingUp = smoothStep(zoom, STUCK_IN_GLOBE_UNTIL_ZOOM, STANDING_UP_FROM_ZOOM);
    const stuckIn = 1 - standingUp;

    // Which way the pin points on the screen, and how much of its length shows (1 = all of it).
    // Standing up, it points straight up the screen. Stuck into the globe, it points straight out of
    // the ground there, which can be any direction on the screen, and looks shorter the more it points at you.
    // While zooming between the two, it turns smoothly from one to the other.
    let pointsX = 0;
    let pointsY = -1;
    let visible = 1;
    let behindTheGlobe = false;  // the spot it's stuck into is around the back (the Earth covers part of it)
    if (stuckIn > 0) {
      const outOfTheGround = directionOutOfTheGlobe(newsPin.city);
      pointsX = stuckIn * outOfTheGround.x * outOfTheGround.showing;
      pointsY = stuckIn * outOfTheGround.y * outOfTheGround.showing - standingUp;
      if (globe) {
        behindTheGlobe = outOfTheGround.facingYou < globe.edgeFacing;
      }
      if (outOfTheGround.facingYou < FAR_AROUND_THE_BACK) {
        visible = 0;
      }
    }

    // sizes: small and thin on the globe, the big pin over the city
    const citySize = citySizeAt(zoom);
    const headSize = blend(GLOBE_HEAD_SIZE, HEAD_SIZE * citySize, standingUp);
    const needleLength = blend(GLOBE_NEEDLE_LENGTH, NEEDLE_LENGTH * citySize, standingUp);
    const needleWidth = blend(GLOBE_NEEDLE_WIDTH, NEEDLE_WIDTH * citySize, standingUp);

    // from the ground to the middle of the head, when the pin is seen from the side
    const reach = needleLength + headSize / 2 - HEAD_OVER_NEEDLE * (headSize / HEAD_SIZE);
    const ground = map.project([newsPin.city.lng, newsPin.city.lat]);

    // off the screen: not drawn
    const container = map.getContainer();
    const offScreen = ground.x < -OFF_SCREEN_MARGIN || ground.x > container.clientWidth + OFF_SCREEN_MARGIN ||
      ground.y < -OFF_SCREEN_MARGIN || ground.y > container.clientHeight + OFF_SCREEN_MARGIN;
    // on a tilted map, a spot past the horizon would float in the sky: not drawn
    const pastTheHorizon = standingUp > 0.5 && ground.y < pinsMap.getHorizonY() + 4;
    if (offScreen || pastTheHorizon) {
      visible = 0;
    }
    return {
      groundX: ground.x,
      groundY: ground.y,
      headX: pointsX * reach,
      headY: pointsY * reach,
      headSize,
      needleWidth,
      standingUp,
      stuckIn,
      visible,
      behindTheGlobe
    };
  }

  /* Pins whose heads would overlap lean away from each other, like two pins pushed into a ball
     close together: the heads move apart and the needles tilt, but each needle stays in its city. */
  function splayOverlappingPins(shapes) {
    const ROUNDS = 12; // pushing two apart can bump into a third, so go over them several times
    for (let round = 0; round < ROUNDS; round++) {
      for (let first = 0; first < shapes.length; first++) {
        for (let second = first + 1; second < shapes.length; second++) {
          pushHeadsApart(shapes[first], shapes[second]);
        }
      }
    }
  }

  /* Names over the pins (once they stand up) never cover each other: going through the pins,
     the cities' news first, a name that would overlap one already shown is hidden. */
  function hideOverlappingNames(pins, shapes) {
    const LABEL_HEIGHT = 25;   // pixels, about the height of a name tag
    const LABEL_SPACE = 4;     // pixels kept between name tags
    const shownBoxes = [];
    const order = pins.map((pin, index) => index);
    order.sort((first, second) => Number(Boolean(pins[first].city.isLandmark)) - Number(Boolean(pins[second].city.isLandmark)));

    for (const index of order) {
      const shape = shapes[index];
      shape.nameShows = false;
      if (shape.visible === 0 || shape.standingUp < 0.5) {
        continue;
      }
      const parts = pins[index].parts;
      if (!parts.labelWidth) {
        parts.labelWidth = parts.label.offsetWidth; // the name never changes, so measure it once
      }
      const middleX = shape.groundX + shape.headX;
      const bottom = shape.groundY + shape.headY - shape.headSize / 2 - LABEL_GAP;
      const box = {
        left: middleX - parts.labelWidth / 2 - LABEL_SPACE,
        right: middleX + parts.labelWidth / 2 + LABEL_SPACE,
        top: bottom - LABEL_HEIGHT - LABEL_SPACE,
        bottom: bottom + LABEL_SPACE
      };
      const overlaps = shownBoxes.some(shown =>
        box.left < shown.right && box.right > shown.left && box.top < shown.bottom && box.bottom > shown.top);
      if (!overlaps) {
        shownBoxes.push(box);
        shape.nameShows = true;
      }
    }
  }

  function pushHeadsApart(pinA, pinB) {
    if (pinA.visible === 0 || pinB.visible === 0) {
      return;
    }
    // where the two heads are on the screen
    const headAX = pinA.groundX + pinA.headX;
    const headAY = pinA.groundY + pinA.headY;
    const headBX = pinB.groundX + pinB.headX;
    const headBY = pinB.groundY + pinB.headY;
    let apartX = headAX - headBX;
    let apartY = headAY - headBY;
    let distance = Math.hypot(apartX, apartY);
    const closestAllowed = (pinA.headSize + pinB.headSize) / 2 + HEAD_GAP;
    if (distance >= closestAllowed) {
      return;
    }
    // heads right on top of each other: push them apart the way their cities are apart (or sideways)
    if (distance < 0.5) {
      apartX = pinA.groundX - pinB.groundX;
      apartY = pinA.groundY - pinB.groundY;
      distance = Math.hypot(apartX, apartY);
      if (distance < 0.5) {
        apartX = 1;
        apartY = 0;
        distance = 1;
      }
    }
    // each head moves half the overlap, straight away from the other
    const halfOverlap = (closestAllowed - distance) / 2;
    const pushX = apartX / distance * halfOverlap;
    const pushY = apartY / distance * halfOverlap;
    pinA.headX += pushX;
    pinA.headY += pushY;
    pinB.headX -= pushX;
    pinB.headY -= pushY;
  }

  function drawPin(newsPin, shape, globe) {
    const parts = newsPin.parts;
    const { headX, headY, headSize, standingUp, stuckIn, visible } = shape;

    // far around the back of the globe, off the screen or past the horizon: out of sight
    parts.pin.style.visibility = visible > 0 ? '' : 'hidden';
    if (visible === 0) {
      return;
    }
    // the spot where the needle goes into the ground, to the exact fraction of a pixel
    parts.pin.style.transform = `translate(${shape.groundX}px, ${shape.groundY}px)`;

    // the needle: from the ground to the middle of the head, turned to point the right way
    const needleLength = Math.hypot(headX, headY);
    const needleTurn = Math.atan2(headX, -headY) * 180 / Math.PI; // degrees clockwise from straight up
    parts.needle.style.height = needleLength + 'px';
    parts.needle.style.width = shape.needleWidth + 'px';
    parts.needle.style.transform = `translateX(-50%) rotate(${needleTurn}deg)`;

    // the head: centered on the end of the needle. Its shading is measured in "em",
    // so setting the font size to the head's size scales the shading with it.
    parts.head.style.width = headSize + 'px';
    parts.head.style.height = headSize + 'px';
    parts.head.style.fontSize = headSize + 'px';
    parts.head.style.transform = `translate(${headX - headSize / 2}px, ${headY - headSize / 2}px)`;
    // the newspaper only shows on the big pin (on the little globe pin it would be a smudge)
    parts.icon.style.opacity = String(standingUp);

    // the name: just above the head, only once it stands up
    parts.label.style.transform =
      `translate(${headX}px, ${headY - headSize / 2 - LABEL_GAP}px) translate(-50%, -100%)`;
    parts.label.style.opacity = shape.nameShows ? String(standingUp) : '0';
    parts.label.style.pointerEvents = shape.nameShows ? '' : 'none';

    // standing up, it bobs above a shadow; stuck into the globe it holds still,
    // with a small dark dent where the needle goes into the ground
    parts.shadow.style.opacity = String(standingUp);
    parts.dent.style.opacity = String(stuckIn);
    parts.floater.classList.toggle('floating', standingUp > 0.5);

    drawCastShadow(parts, shape);

    // Around the back of the globe, the Earth is in front of the pin: whatever part of it is over
    // the globe is covered, and only what sticks out past its edge shows. (The cover is a "mask": a
    // picture over the pin's cover box that's see-through inside the globe's circle and solid outside it.
    // The cover box reaches COVER_REACH pixels around the spot where the needle goes in.)
    if (shape.behindTheGlobe && globe) {
      const circleX = globe.x - shape.groundX + COVER_REACH;
      const circleY = globe.y - shape.groundY + COVER_REACH;
      const radius = globe.radius;
      const cover = `radial-gradient(circle ${radius}px at ${circleX}px ${circleY}px, ` +
        `transparent ${radius - 0.5}px, black ${radius + 0.5}px)`;
      setMask(parts.cover, cover);
    } else {
      setMask(parts.cover, '');
    }
  }

  // Stuck into the globe, the pin casts a soft shadow on the ground: a thin line for the needle,
  // ending in a round blur for the head, falling away from the light. Standing up over a city,
  // the round shadow under it takes over.
  function drawCastShadow(parts, shape) {
    const darkness = shape.stuckIn * SHADOW_DARKNESS;
    parts.cast.style.opacity = String(darkness);
    if (darkness === 0) {
      return;
    }
    const pinLength = Math.hypot(shape.headX, shape.headY);
    const shadowLength = pinLength * SHADOW_LENGTH;
    const shadowTurn = Math.atan2(SHADOW_DIRECTION_X, -SHADOW_DIRECTION_Y) * 180 / Math.PI;
    parts.castNeedle.style.height = shadowLength + 'px';
    parts.castNeedle.style.width = shape.needleWidth + 'px';
    parts.castNeedle.style.transform = `translateX(-50%) rotate(${shadowTurn}deg)`;
    const shadowHeadSize = shape.headSize * 0.9;
    const shadowHeadX = SHADOW_DIRECTION_X * shadowLength - shadowHeadSize / 2;
    const shadowHeadY = SHADOW_DIRECTION_Y * shadowLength - shadowHeadSize / 2;
    parts.castHead.style.width = shadowHeadSize + 'px';
    parts.castHead.style.height = shadowHeadSize + 'px';
    parts.castHead.style.transform = `translate(${shadowHeadX}px, ${shadowHeadY}px)`;
  }

  // put a mask on an element, or take it off ('')
  function setMask(element, picture) {
    element.style.webkitMaskImage = picture;
    element.style.maskImage = picture;
  }

  /* Which way "straight out of the ground" points on the screen at a city on the round globe,
     worked out exactly from the shape of the Earth and where the camera looks from.
     (Measuring it off the screen instead shook: tiny rounding errors moved it every frame.)

     Everything is arrows from the middle of the Earth, 1 long:
       - "out of the ground" at the city,
       - toward the camera, and the screen's "right" and "up", worked out from the middle of the
         screen and how the map is turned (bearing) and tilted (pitch).
     How much the city's arrow goes along the screen's right and up is the direction the pin leans
     on the screen, and how long it looks. How much it goes toward the camera says whether the city
     is on the side of the Earth you can see. */
  function directionOutOfTheGlobe(city) {
    const map = pinsMap.gl;
    const center = map.getCenter();
    const toRadians = Math.PI / 180;
    const bearing = map.getBearing() * toRadians;
    const pitch = map.getPitch() * toRadians;

    const outAtCity = arrowOutOfTheGround(city.lat, city.lng);
    const outAtCenter = arrowOutOfTheGround(center.lat, center.lng);

    // east and north along the ground at the middle of the screen
    const centerLat = center.lat * toRadians;
    const centerLng = center.lng * toRadians;
    const east = [-Math.sin(centerLng), Math.cos(centerLng), 0];
    const north = [
      -Math.sin(centerLat) * Math.cos(centerLng),
      -Math.sin(centerLat) * Math.sin(centerLng),
      Math.cos(centerLat)
    ];

    // the map turned by its bearing: which way the screen's up and right point along the ground
    const groundUp = addArrows(scaleArrow(north, Math.cos(bearing)), scaleArrow(east, Math.sin(bearing)));
    const screenRight = addArrows(scaleArrow(east, Math.cos(bearing)), scaleArrow(north, -Math.sin(bearing)));

    // tilted back by the pitch: the camera moves toward the bottom of the screen and looks ahead
    const screenUp = addArrows(scaleArrow(groundUp, Math.cos(pitch)), scaleArrow(outAtCenter, Math.sin(pitch)));
    const towardCamera = addArrows(scaleArrow(outAtCenter, Math.cos(pitch)), scaleArrow(groundUp, -Math.sin(pitch)));

    // on the screen, "down" is positive y
    const x = dot(outAtCity, screenRight);
    const y = -dot(outAtCity, screenUp);
    const showing = Math.hypot(x, y);
    const facingYou = dot(outAtCity, towardCamera);

    if (showing < 1e-6) {
      return { x: 0, y: -1, showing: 0, facingYou };
    }
    return { x: x / showing, y: y / showing, showing, facingYou };
  }

  // the arrow from the middle of the Earth straight out through a place on the ground
  function arrowOutOfTheGround(lat, lng) {
    const toRadians = Math.PI / 180;
    const latRadians = lat * toRadians;
    const lngRadians = lng * toRadians;
    return [
      Math.cos(latRadians) * Math.cos(lngRadians),
      Math.cos(latRadians) * Math.sin(lngRadians),
      Math.sin(latRadians)
    ];
  }

  function addArrows(first, second) {
    return [first[0] + second[0], first[1] + second[1], first[2] + second[2]];
  }

  function scaleArrow(arrow, amount) {
    return [arrow[0] * amount, arrow[1] * amount, arrow[2] * amount];
  }

  function dot(first, second) {
    return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
  }

  /* ---------- the news window ---------- */

  function makeNewsWindow() {
    newsWindow = document.createElement('section');
    newsWindow.className = 'city-news';
    newsWindow.hidden = true;
    newsWindow.setAttribute('aria-live', 'polite');
    // while this window is open, the map behind it is blurred so its words are easy to read
    // (style.css: .city-window-open; the pins themselves stay sharp)
    new MutationObserver(() => {
      document.documentElement.classList.toggle('city-window-open', !newsWindow.hidden);
      if (window.PinsPick) {
        window.PinsPick('city', !newsWindow.hidden, document.querySelector('.cn-picked'));
      }
      if (newsWindow.hidden) {
        for (const pin of document.querySelectorAll('.cn-picked')) {
          pin.classList.remove('cn-picked');
        }
      }
    }).observe(newsWindow, { attributes: true, attributeFilter: ['hidden'] });
    newsWindow.innerHTML =
      '<header class="cn-top">' +
        `<span class="cn-icon">${PLACE_ICON}</span>` +
        '<div class="cn-titles"><h2 class="cn-title"></h2><p class="cn-sub"></p></div>' +
        `<button class="cn-close cn-grow" aria-label="Widen to the City Hub" hidden>${GROW_ICON}</button>` +
        `<button class="cn-close" aria-label="Close the news">${CLOSE_ICON}</button>` +
      '</header>' +
      '<button type="button" class="cn-open-page" hidden></button>' +
      '<div class="cn-body"></div>';
    document.body.appendChild(newsWindow);

    newsWindow.querySelector('.cn-close:not(.cn-grow)').addEventListener('click', () => closeNews());
    newsWindow.querySelector('.cn-grow').addEventListener('click', () => widenToCityPage());
    newsWindow.querySelector('.cn-open-page').addEventListener('click', () => widenToCityPage());

    // A tap anywhere outside the window sends it back into its pin. Dragging the map doesn't count,
    // and neither does tapping a news pin (that opens that pin's news instead).
    const MOST_TAP_MOVEMENT = 6; // pixels: a finger or mouse that moved more than this was dragging
    let pressedAt = null;
    document.addEventListener('pointerdown', event => {
      pressedAt = { x: event.clientX, y: event.clientY };
    }, true);
    document.addEventListener('pointerup', event => {
      if (!pressedAt || newsWindow.hidden) {
        return;
      }
      const moved = Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y);
      pressedAt = null;
      const wasATap = moved <= MOST_TAP_MOVEMENT;
      const insideTheWindow = newsWindow.contains(event.target);
      const onANewsPin = Boolean(event.target.closest && event.target.closest('.news-pin'));
      if (wasATap && !insideTheWindow && !onANewsPin) {
        closeNews();
      }
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeNews();
      }
    });
  }

  const GROW_MS = 420;                 // how long the window takes to grow out of the pin
  const SHRINK_MS = 300;               // ...and to shrink back into it
  const GROW_EASING = 'cubic-bezier(.2, .85, .25, 1)';
  const SHRINK_EASING = 'cubic-bezier(.4, 0, .9, .4)';
  let openPinHead = null;              // the head of the pin the open window came out of
  let shrinking = null;                // the animation while the window shrinks back into its pin

  // the window grows out of the pin, from the tip of its sharp point
  // noGrowing: show it at once (coming back from the big city page, which shrinks into it)
  // onlyWhereItIs: the welcome screen, before signing up: the window just says where the place is
  function openNews(city, pinHead, noGrowing, onlyWhereItIs) {
    // a window still shrinking into another pin: finish that first
    if (shrinking) {
      shrinking.cancel();
      shrinking = null;
    }
    stuckToPin = null; // a new window fits itself to the screen (see "moving the map with the window open")
    windowWaitsForPin = false;
    openCityName = city.name;
    openCity = city;
    openPinHead = pinHead;
    // this city's pin stays sharp while everything else on the map blurs (style.css: .city-window-open)
    for (const other of document.querySelectorAll('.cn-picked')) {
      other.classList.remove('cn-picked');
    }
    const pickedPin = pinHead && pinHead.closest ? pinHead.closest('.news-pin') : null;
    if (pickedPin) {
      pickedPin.classList.add('cn-picked');
    }
    if (window.PinsPick) {
      window.PinsPick('city', true, pickedPin); // (going straight from one city to another too)
    }

    // a city with its own big page: the widen button, and a row that opens the page
    const bigPage = hasBigPage(city) && !onlyWhereItIs;
    newsWindow.querySelector('.cn-grow').hidden = !bigPage;
    const openPageRow = newsWindow.querySelector('.cn-open-page');
    openPageRow.hidden = !bigPage;
    if (bigPage) {
      openPageRow.innerHTML = `<b>${city.name} City Hub</b><small>Local news, Top pins, Top Restaurants and Town Square</small><span aria-hidden="true">›</span>`;
    }

    // the globe holds still while you read (it turns again when the window closes)
    pinsMap.holdSpin('news');
    newsWindow.hidden = false;
    newsWindow.classList.toggle('cn-preview', bigPage);
    if (onlyWhereItIs) {
      showWhereItIs(city);
    } else if (city.isLandmark) {
      showNoAccessYet(city);
    } else if (bigPage) {
      // a city with a page: the small window is just a preview, the city's name and a row
      // that opens its page (the news is on the page)
      showPagePreview(city);
    } else {
      // the header says where the news is from: the city and its state, like "Norfolk, VA"
      newsWindow.querySelector('.cn-icon').innerHTML = PLACE_ICON;
      newsWindow.querySelector('.cn-title').textContent = city.header || `${city.name}, ${city.state}`;
      newsWindow.querySelector('.cn-sub').textContent = 'Latest local headlines';
      showHeadlinesFor(city);
    }
    // The window opens right next to its pin (above it, or under it near the top of the screen),
    // and the map holds still. (Sliding the map to line the pin up under the window felt like
    // everything jumped sideways each time a pin was tapped.)
    placeNewsWindow();
    if (noGrowing) {
      return;
    }

    newsWindow.animate(
      [
        { transform: 'scale(0.04)', opacity: 0, borderRadius: '50%' },
        { transform: 'scale(1)', opacity: 1, borderRadius: '22px' }
      ],
      { duration: GROW_MS, easing: GROW_EASING }
    );
  }

  // the widen button: the big city page grows out of this window
  function widenToCityPage() {
    if (!openCity || !hasBigPage(openCity)) {
      return;
    }
    const city = openCity;
    const head = openPinHead;
    const windowBox = newsWindow.getBoundingClientRect();
    // the small window goes away at once (the big page takes its place)
    openCityName = null;
    openCity = null;
    stopUpdatingBySelf();
    newsWindow.hidden = true;
    pinsMap.releaseSpin('news'); // (the big page holds the globe still itself)
    window.PinsCityPage.open(city, head, windowBox);
  }

  // the big city page's shrink button: back to the small window on the pin
  // (returns the window's box, for the page to shrink into, or null)
  function backToSmallWindow(city, pinHead) {
    const pinIsThere = pinHead && pinHead.isConnected && pinHead.getClientRects().length > 0;
    if (!pinIsThere) {
      return null;
    }
    openNews(city, pinHead, true);
    return newsWindow.getBoundingClientRect();
  }

  function closeNews() {
    if (!newsWindow || newsWindow.hidden || shrinking) {
      return;
    }
    openCityName = null;
    openCity = null;
    stopUpdatingBySelf();

    // the globe carries on turning (if you're looking at the whole world)
    pinsMap.releaseSpin('news');

    // the pin has gone (off the map): just close
    const pinIsThere = openPinHead && openPinHead.isConnected && openPinHead.getClientRects().length > 0;
    if (!pinIsThere) {
      newsWindow.hidden = true;
      return;
    }

    // shrink back into the pin (wherever it is now, if the map moved)
    placeNewsWindow();
    shrinking = newsWindow.animate(
      [
        { transform: 'scale(1)', opacity: 1, borderRadius: '22px' },
        { transform: 'scale(0.04)', opacity: 0, borderRadius: '50%' }
      ],
      { duration: SHRINK_MS, easing: SHRINK_EASING }
    );
    shrinking.onfinish = () => {
      shrinking = null;
      newsWindow.hidden = true;
    };
  }

  /* The window comes straight out of the pin, like a profile card: above the pin, with a sharp
     point aimed down at it. The map holds still when it opens. It moves with the pin when the map moves, and it always
     stays inside the clear part of the screen: never over the side bar, the buttons along the
     right edge, or the location switcher. */
  const POINTER_SIZE = 10;             // how far the sharp point sticks out of the window
  const MOST_WINDOW_HEIGHT = 440;      // (leaves room under it for the pin, like a profile card)
  const MOST_WINDOW_WIDTH = 330;
  const SMALLEST_WINDOW_HEIGHT = 120;
  const SMALLEST_POINTER_INSET = 22;   // the point stays this far in from the window's corners
  const GAP_FROM_CONTROLS = 8;         // pixels between the window and the app's buttons

  // the app's buttons along the right edge of the screen: the side bar, the zoom bar,
  // the "my location" button and the "pin in" button
  const RIGHT_EDGE_CONTROLS = ['.dock', '#zbar', '#btnLocate', '#btnPin'];

  // true when an element is on the screen and can be seen
  function isShowing(element) {
    if (!element || element.hidden || element.getClientRects().length === 0) {
      return false;
    }
    const style = getComputedStyle(element);
    return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0;
  }

  // The part of the screen the window may use: left of the buttons along the right edge,
  // and below the location switcher ("Virginia") in the top left corner.
  function clearArea() {
    const onAPhone = innerWidth < 600;
    const margin = onAPhone ? 8 : 16;

    let right = innerWidth - margin;
    for (const selector of RIGHT_EDGE_CONTROLS) {
      const control = document.querySelector(selector);
      if (!isShowing(control)) {
        continue;
      }
      const box = control.getBoundingClientRect();
      const onTheRightSide = box.left > innerWidth / 2;
      if (onTheRightSide) {
        right = Math.min(right, box.left - GAP_FROM_CONTROLS);
      }
    }

    // the sign-up window on the left (the welcome screen, on a computer)
    let left = margin;
    const signUpWindow = document.getElementById('sheet');
    if (isShowing(signUpWindow)) {
      const box = signUpWindow.getBoundingClientRect();
      const onTheLeftSide = box.right < innerWidth / 2;
      if (onTheLeftSide) {
        left = Math.max(left, box.right + GAP_FROM_CONTROLS);
      }
    }

    let top = margin;
    const switcher = document.querySelector('.region-switcher');
    if (isShowing(switcher)) {
      top = Math.max(top, switcher.getBoundingClientRect().bottom + GAP_FROM_CONTROLS);
    }

    return { left, top, right, bottom: innerHeight - margin };
  }

  function placeNewsWindow() {
    const area = clearArea();
    const windowWidth = Math.min(MOST_WINDOW_WIDTH, area.right - area.left);
    newsWindow.style.width = windowWidth + 'px';

    const pinIsThere = openPinHead && openPinHead.isConnected && openPinHead.getClientRects().length > 0;
    if (!pinIsThere) {
      // no pin to come out of: the top middle of the clear part of the screen
      newsWindow.dataset.side = '';
      newsWindow.style.left = (area.left + (area.right - area.left - windowWidth) / 2) + 'px';
      newsWindow.style.top = area.top + 'px';
      newsWindow.style.maxHeight = showsTheNewsNow() ? Math.min(MOST_WINDOW_HEIGHT, area.bottom - area.top) + 'px' : 'none';
      return;
    }

    // the pin's head, and the spot where its needle goes into the ground
    const headBox = openPinHead.getBoundingClientRect();
    const groundBox = openPinHead.closest('.news-pin').getBoundingClientRect();
    const head = {
      left: headBox.left,
      right: headBox.right,
      top: topOfThePin(headBox),
      middleX: headBox.left + headBox.width / 2,
      middleY: headBox.top + headBox.height / 2
    };

    // Above the pin, like a profile card. Only when there's really no room above
    // (the pin is near the top of the screen) does it go under the pin.
    // (a window with no news to scroll, like a city's preview, needs room for all of itself)
    const roomAbove = head.top - POINTER_SIZE - area.top;
    const roomNeeded = showsTheNewsNow() ? SMALLEST_WINDOW_HEIGHT : plannedWindowHeight();
    const side = roomAbove >= roomNeeded ? 'above' : 'below';
    placeAboveOrUnderThePin(side, head, groundBox.top, windowWidth, area);
  }

  // true while the window shows a city's news (which scrolls); false for a city's preview,
  // a landmark, or the welcome screen's "where it is"
  function showsTheNewsNow() {
    return Boolean(openCity && !openCity.isLandmark && !newsWindow.classList.contains('cn-preview'));
  }

  // a number kept between a smallest and a largest value
  function keepBetween(value, smallest, largest) {
    return Math.max(smallest, Math.min(largest, value));
  }

  // above the pin or under it (narrow screens like phones), the point aimed at the pin
  function placeAboveOrUnderThePin(side, head, groundY, windowWidth, area) {
    const roomAbove = head.top - POINTER_SIZE - area.top;
    const roomBelow = area.bottom - groundY - POINTER_SIZE;
    const room = side === 'above' ? roomAbove : roomBelow;
    const height = keepBetween(room, SMALLEST_WINDOW_HEIGHT, Math.min(cardHeight(), area.bottom - area.top));
    // the news scrolls inside the window, so it can be cut to the room there is.
    // Anything else (a city's preview with its "Open the city page" button) is always all there.
    newsWindow.style.maxHeight = showsTheNewsNow() ? height + 'px' : 'none';
    const windowHeight = newsWindow.offsetHeight;

    let top;
    if (side === 'above') {
      top = head.top - POINTER_SIZE - windowHeight;
    } else {
      top = groundY + POINTER_SIZE;
    }
    // never past the clear part of the screen (even when the pin is right at its edge)
    top = keepBetween(top, area.top, area.bottom - windowHeight);

    // centered over the pin, but kept inside the clear part of the screen
    const left = keepBetween(head.middleX - windowWidth / 2, area.left, area.right - windowWidth);
    const pointerX = keepBetween(head.middleX - left, SMALLEST_POINTER_INSET, windowWidth - SMALLEST_POINTER_INSET);

    newsWindow.dataset.side = side;
    newsWindow.style.left = left + 'px';
    newsWindow.style.top = top + 'px';
    newsWindow.style.setProperty('--pointer-x', pointerX + 'px');

    const tipY = side === 'above' ? windowHeight + POINTER_SIZE : -POINTER_SIZE;
    newsWindow.style.transformOrigin = `${pointerX}px ${tipY}px`;
  }

  // the top of the open pin: its name tag over the head when that's showing, or else its head
  function topOfThePin(headBox) {
    const label = openPinHead.parentElement.querySelector('.np-label');
    const labelIsShowing = label && Number(label.style.opacity || 1) > 0.5;
    if (!labelIsShowing) {
      return headBox.top;
    }
    return Math.min(headBox.top, label.getBoundingClientRect().top);
  }

  const ROOM_FOR_PIN = 150;            // the window never gets so tall there's no room left for the pin

  // how tall the window is: as tall as it needs (a landmark's), or a set height for a city's
  // news, so it doesn't jump while the stories load
  function cardHeight() {
    const area = clearArea();
    const most = Math.min(MOST_WINDOW_HEIGHT, area.bottom - area.top - ROOM_FOR_PIN);
    return Math.max(SMALLEST_WINDOW_HEIGHT, most);
  }

  // How tall the window will be once it's filled in: a city's news fills the whole card height
  // (it's still loading when the map slides); a landmark's window is only as tall as its words.
  function plannedWindowHeight() {
    if (showsTheNewsNow()) {
      return cardHeight();
    }
    const maxHeightBefore = newsWindow.style.maxHeight;
    newsWindow.style.maxHeight = 'none';
    const fullHeight = newsWindow.offsetHeight;
    newsWindow.style.maxHeight = maxHeightBefore;
    return Math.min(fullHeight, cardHeight());
  }

  let windowWaitsForPin = false; // true while the map slides the pin up under the window

  // keep the window on its pin while the map moves
  /* ---------- moving the map with the window open ----------
     Drag the map and the window stays stuck to its pin, at its own size: it slides away with the
     city (even off the screen) instead of squeezing against the edge of the screen. Coming back
     to the pin, it's right there with it. Opening a window (or turning the phone) fits it again. */
  let stuckToPin = null; // { side, fromPinX, fromPinY } while it rides along with the pin, or null

  // the middle of the pin's head on the screen, or null when the pin isn't there
  function pinHeadMiddle() {
    const pinIsThere = openPinHead && openPinHead.isConnected && openPinHead.getClientRects().length > 0;
    if (!pinIsThere) {
      return null;
    }
    const headBox = openPinHead.getBoundingClientRect();
    return { x: headBox.left + headBox.width / 2, y: headBox.top + headBox.height / 2 };
  }

  // from now on the window keeps the same spot next to its pin, wherever the pin goes
  function stickToPin() {
    const pin = pinHeadMiddle();
    if (!pin || newsWindow.hidden) {
      return;
    }
    const box = newsWindow.getBoundingClientRect();
    const side = newsWindow.dataset.side;
    stuckToPin = {
      side,
      fromPinX: box.left - pin.x,
      // above the pin, the window's bottom stays put (so a story dropping open grows it upward);
      // under it, its top stays put
      fromPinY: side === 'above' ? box.bottom - pin.y : box.top - pin.y
    };
  }

  function rideAlongWithPin() {
    const pin = pinHeadMiddle();
    if (!pin) {
      return;
    }
    const left = pin.x + stuckToPin.fromPinX;
    let top = pin.y + stuckToPin.fromPinY;
    if (stuckToPin.side === 'above') {
      top -= newsWindow.offsetHeight;
    }
    newsWindow.style.left = left + 'px';
    newsWindow.style.top = top + 'px';
  }

  function keepWindowOnPin() {
    if (!newsWindow || newsWindow.hidden || windowWaitsForPin) {
      return;
    }
    if (stuckToPin) {
      rideAlongWithPin();
    } else {
      placeNewsWindow();
    }
  }
  addEventListener('resize', () => {
    stuckToPin = null; // a new screen size: fit it again
    keepWindowOnPin();
  });

  /* ---------- a landmark somewhere Pins isn't open yet ---------- */

  // a city with a page: its name, where it is, and the row that opens the page (nothing else)
  function showPagePreview(city) {
    stopUpdatingBySelf();
    const stateName = STATE_NAMES[city.state] || city.state;
    newsWindow.querySelector('.cn-icon').innerHTML = PLACE_ICON;
    newsWindow.querySelector('.cn-title').textContent = city.header || `${city.name}, ${city.state}`;
    newsWindow.querySelector('.cn-sub').textContent = `City Hub · ${stateName}`;
    newsWindow.querySelector('.cn-body').innerHTML = '';
  }

  // the welcome screen: the place's name, where it is, and a nudge to sign up
  function showWhereItIs(place) {
    stopUpdatingBySelf();
    let name = place.name;
    let where = place.where;
    if (!place.isLandmark) {
      const stateName = STATE_NAMES[place.state] || place.state;
      name = place.header ? place.header.split(',')[0] : place.name;
      where = `${stateName}, United States`;
    }
    newsWindow.querySelector('.cn-icon').innerHTML = PLACE_ICON;
    newsWindow.querySelector('.cn-title').textContent = name;
    newsWindow.querySelector('.cn-sub').textContent = where;

    const body = newsWindow.querySelector('.cn-body');
    body.innerHTML = '';
    const note = document.createElement('p');
    note.className = 'cn-note cn-where-note';
    note.textContent = place.isLandmark
      ? `📍 ${place.name} is in ${place.where}.`
      : `📍 ${name} is in ${where}. Sign up to see what's happening here.`;
    body.appendChild(note);
    body.scrollTop = 0;
  }

  function showNoAccessYet(landmark) {
    stopUpdatingBySelf();
    newsWindow.querySelector('.cn-icon').innerHTML = PLACE_ICON;
    newsWindow.querySelector('.cn-title').textContent = landmark.name;
    newsWindow.querySelector('.cn-sub').textContent = landmark.where;

    const body = newsWindow.querySelector('.cn-body');
    body.innerHTML = '';
    const note = document.createElement('div');
    note.className = 'cn-locked';
    note.innerHTML = `<span class="cn-lock">${LOCK_ICON}</span>`;
    const title = document.createElement('b');
    title.textContent = NO_ACCESS_TITLE;
    const earlyAccess = document.createElement('p');
    earlyAccess.textContent = EARLY_ACCESS_NOTE;
    note.appendChild(title);
    note.appendChild(earlyAccess);
    body.appendChild(note);
    body.scrollTop = 0;
  }

  /* ---------- loading the headlines ----------
     Opening a city shows the stories loaded before straight away (if there are some),
     then loads the newest ones. While the window stays open, it does that again by itself
     every few minutes. */

  let updateTimer = null;       // checks for new stories while a window is open
  let updatedTimeTimer = null;  // keeps "updated 3 min ago" up to date
  let openStoryLink = null;     // the story whose summary is open, so it stays open when the list updates

  async function showHeadlinesFor(city) {
    const body = newsWindow.querySelector('.cn-body');
    body.scrollTop = 0;
    openStoryLink = null;

    const saved = savedNews.get(city.name);
    if (saved) {
      drawHeadlines(body, saved.headlines, city, new Set());
      showUpdatedTime(city);
    } else {
      body.innerHTML = '<p class="cn-note">Loading the news…</p>';
    }

    const savedIsFresh = saved && Date.now() - saved.savedAt < UPDATE_EVERY_MINUTES * 60 * 1000;
    if (!savedIsFresh) {
      await updateHeadlines(city);
    }
    startUpdatingBySelf(city);
  }

  // load the newest stories and redraw the list, marking the ones that weren't there before
  async function updateHeadlines(city) {
    const body = newsWindow.querySelector('.cn-body');
    const saved = savedNews.get(city.name);
    try {
      const headlines = await loadHeadlines(city);
      const newLinks = new Set();
      if (saved) {
        const linksBefore = new Set(saved.headlines.map(headline => headline.link));
        for (const headline of headlines) {
          if (!linksBefore.has(headline.link)) {
            newLinks.add(headline.link);
          }
        }
      }
      savedNews.set(city.name, { headlines, savedAt: Date.now() });
      // you may have closed it, or opened another city, while it loaded
      if (openCityName !== city.name) {
        return;
      }
      drawHeadlines(body, headlines, city, newLinks);
      showUpdatedTime(city);
    } catch (error) {
      if (openCityName !== city.name) {
        return;
      }
      // keep showing the stories from before, if there are some
      if (!saved) {
        drawLocalSites(body, city, "Couldn't load the headlines right now. Try these local news sites:");
      }
    }
  }

  function startUpdatingBySelf(city) {
    stopUpdatingBySelf();
    if (openCityName !== city.name) {
      return;
    }
    updateTimer = setInterval(() => updateHeadlines(city), UPDATE_EVERY_MINUTES * 60 * 1000);
    updatedTimeTimer = setInterval(() => showUpdatedTime(city), UPDATED_TIME_EVERY_MS);
  }

  function stopUpdatingBySelf() {
    clearInterval(updateTimer);
    clearInterval(updatedTimeTimer);
    updateTimer = null;
    updatedTimeTimer = null;
  }

  // under the city's name: when the stories were last checked
  function showUpdatedTime(city) {
    const saved = savedNews.get(city.name);
    if (!saved || openCityName !== city.name) {
      return;
    }
    const updated = howLongAgo(new Date(saved.savedAt));
    newsWindow.querySelector('.cn-sub').textContent = `Local news · updated ${updated}`;
  }

  // every station's stories for a city, newest first, each story once
  async function loadHeadlines(city) {
    const answers = await Promise.allSettled(city.feeds.map(loadFeed));
    const allStories = [];
    let anyFeedLoaded = false;
    for (const answer of answers) {
      if (answer.status === 'fulfilled') {
        anyFeedLoaded = true;
        allStories.push(...answer.value);
      }
    }
    if (!anyFeedLoaded) {
      throw new Error('None of the news feeds loaded');
    }

    allStories.sort((first, second) => timeOf(second) - timeOf(first));

    const oldest = Date.now() - NEWS_FROM_LAST_DAYS * 24 * 60 * 60 * 1000;
    const seenLinks = new Set();
    const seenTitles = new Set();
    const headlines = [];
    for (const story of allStories) {
      const titleKey = story.title.toLowerCase();
      const alreadyHaveIt = seenLinks.has(story.link) || seenTitles.has(titleKey);
      const tooOld = story.publishedAt && story.publishedAt.getTime() < oldest;
      if (alreadyHaveIt || tooOld) {
        continue;
      }
      seenLinks.add(story.link);
      seenTitles.add(titleKey);
      headlines.push(story);
      if (headlines.length === HOW_MANY_HEADLINES) {
        break;
      }
    }
    return headlines;
  }

  function timeOf(story) {
    return story.publishedAt ? story.publishedAt.getTime() : 0;
  }

  // one station's stories
  const BUSY_RETRY_MS = 1500; // the feed reader said "too many at once": ask once more after this
  async function loadFeed(feed) {
    const readerAddress = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(feed.url);
    let response = await fetch(readerAddress);
    if (response.status === 429) {
      await new Promise(resolve => setTimeout(resolve, BUSY_RETRY_MS));
      response = await fetch(readerAddress);
    }
    if (!response.ok) {
      throw new Error(`${feed.name} answered with ${response.status}`);
    }
    const answer = await response.json();
    if (answer.status !== 'ok' || !Array.isArray(answer.items)) {
      throw new Error(`${feed.name} sent back no stories`);
    }

    const stories = answer.items.map(item => readStory(item, feed));
    if (!feed.onlyStoriesAbout) {
      return stories;
    }
    // a station covering the whole area: only stories that mention the city
    const cityName = feed.onlyStoriesAbout.toLowerCase();
    return stories.filter(story => (story.title + ' ' + story.summary).toLowerCase().includes(cityName));
  }

  function readStory(item, feed) {
    // rss2json gives times like "2026-12-24 19:36:01" in UTC
    const publishedAt = item.pubDate ? new Date(item.pubDate.replace(' ', 'T') + 'Z') : null;
    return {
      title: plainText(item.title),
      summary: shortSummary(plainText(item.description)),
      source: feed.name,
      link: item.link,
      picture: pictureOf(item),
      publishedAt: publishedAt && !isNaN(publishedAt) ? publishedAt : null
    };
  }

  // the words of a bit of web page, without its tags (a parsed page like this never runs or loads anything)
  function plainText(html) {
    const page = new DOMParser().parseFromString(html || '', 'text/html');
    let words = (page.body.textContent || '').replace(/\s+/g, ' ').trim();
    // WordPress feeds end with "The post ... appeared first on WAVY.com."
    words = words.replace(/\s*The post .* appeared first on .*$/i, '');
    return words;
  }

  // a summary short enough to read at a glance: cut at a word, with "…"
  function shortSummary(words) {
    if (words.length <= LONGEST_SUMMARY) {
      return words;
    }
    const cut = words.slice(0, LONGEST_SUMMARY);
    const lastSpace = cut.lastIndexOf(' ');
    return cut.slice(0, lastSpace > 0 ? lastSpace : LONGEST_SUMMARY).replace(/[\s,.;:-]+$/, '') + '…';
  }

  // the story's picture, if its feed has one
  function pictureOf(item) {
    const enclosure = item.enclosure || {};
    const looksLikeAPicture = /\.(jpe?g|png|webp|gif)(\?|$)/i.test(enclosure.link || '');
    const isAPicture = (enclosure.type || '').startsWith('image') || looksLikeAPicture;
    if (enclosure.link && isAPicture) {
      return enclosure.link;
    }
    return item.thumbnail || '';
  }

  /* ---------- drawing the window's contents ---------- */

  function drawHeadlines(body, headlines, city, newLinks) {
    if (headlines.length === 0) {
      drawLocalSites(body, city, 'No headlines from the last week. Try these local news sites:');
      return;
    }
    // redrawing after an update: stay where you had scrolled to
    const scrolledTo = body.scrollTop;
    body.innerHTML = '';
    const list = document.createElement('ol');
    list.className = 'cn-list';
    for (const headline of headlines) {
      const isNew = newLinks.has(headline.link);
      list.appendChild(makeHeadlineRow(headline, isNew));
    }
    body.appendChild(list);
    body.appendChild(makeLocalSiteLinks(city, 'More local news'));
    body.scrollTop = scrolledTo;
    keepWindowOnPin();
  }

  // one story: its headline, and under it a summary that opens when you tap the headline
  function makeHeadlineRow(headline, isNew) {
    const row = document.createElement('li');
    row.className = 'cn-row';

    const button = document.createElement('button');
    button.className = 'cn-story';
    button.type = 'button';

    const title = document.createElement('b');
    title.textContent = headline.title;
    button.appendChild(title);

    const details = document.createElement('span');
    details.className = 'cn-details';
    if (isNew) {
      const newTag = document.createElement('i');
      newTag.className = 'cn-new';
      newTag.textContent = 'NEW';
      details.appendChild(newTag);
    }
    const timeAgo = headline.publishedAt ? howLongAgo(headline.publishedAt) : '';
    details.appendChild(document.createTextNode([headline.source, timeAgo].filter(Boolean).join(' · ')));
    button.appendChild(details);
    row.appendChild(button);

    // the summary, hidden until the headline is tapped
    const summary = document.createElement('div');
    summary.className = 'cn-summary';
    if (headline.picture) {
      const picture = document.createElement('img');
      picture.className = 'cn-picture';
      picture.src = headline.picture;
      picture.alt = '';
      picture.loading = 'lazy';
      picture.referrerPolicy = 'no-referrer';
      // a picture that won't load just goes away
      picture.addEventListener('error', () => picture.remove());
      summary.appendChild(picture);
    }
    const words = document.createElement('p');
    words.textContent = headline.summary || 'No summary for this story yet.';
    summary.appendChild(words);
    const readMore = document.createElement('a');
    readMore.className = 'cn-read';
    readMore.href = headline.link;
    readMore.target = '_blank';
    readMore.rel = 'noopener';
    readMore.textContent = `Read the full story on ${headline.source} →`;
    summary.appendChild(readMore);
    row.appendChild(summary);

    // tap the headline: open its summary (and close any other one), or close it again
    const isOpen = openStoryLink === headline.link;
    row.classList.toggle('open', isOpen);
    button.setAttribute('aria-expanded', String(isOpen));
    button.addEventListener('click', () => toggleStory(row, button, headline.link));
    return row;
  }

  // Tap a headline: its story drops down smoothly under it (and any other open story folds back up).
  // Tap it again: it folds back up.
  const STORY_DROP_MS = 340;
  const STORY_EASING = 'cubic-bezier(.2, .8, .2, 1)';

  function toggleStory(row, button, link) {
    const wasOpen = row.classList.contains('open');
    for (const otherRow of row.parentElement.querySelectorAll('.cn-row.open')) {
      foldStoryUp(otherRow);
    }
    if (wasOpen) {
      openStoryLink = null;
    } else {
      dropStoryDown(row, button);
      openStoryLink = link;
    }
    keepWindowOnPinWhileItChanges();
  }

  // the story grows from nothing to its full height, and its words slide down into place
  function dropStoryDown(row, button) {
    row.classList.remove('closing');
    row.classList.add('open');
    button.setAttribute('aria-expanded', 'true');
    const summary = row.querySelector('.cn-summary');
    if (!summary) {
      return;
    }
    const fullHeight = summary.scrollHeight;
    summary.animate(
      [
        { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 },
        { height: fullHeight + 'px', opacity: 1 }
      ],
      { duration: STORY_DROP_MS, easing: STORY_EASING }
    );
  }

  // the story shrinks back up into its headline, then hides
  function foldStoryUp(row) {
    row.classList.remove('open');
    row.querySelector('.cn-story').setAttribute('aria-expanded', 'false');
    const summary = row.querySelector('.cn-summary');
    if (!summary) {
      return;
    }
    row.classList.add('closing'); // keeps it showing while it folds (style.css)
    const fullHeight = summary.scrollHeight;
    const folding = summary.animate(
      [
        { height: fullHeight + 'px', opacity: 1 },
        { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 }
      ],
      { duration: STORY_DROP_MS, easing: STORY_EASING }
    );
    folding.onfinish = () => row.classList.remove('closing');
  }

  // the window gets taller or shorter as a story drops down or folds up: keep it on its pin the whole time
  function keepWindowOnPinWhileItChanges() {
    const until = performance.now() + STORY_DROP_MS + 50;
    function followOneFrame() {
      keepWindowOnPin();
      if (performance.now() < until) {
        requestAnimationFrame(followOneFrame);
      }
    }
    followOneFrame();
  }

  function drawLocalSites(body, city, message) {
    body.innerHTML = '';
    const note = document.createElement('p');
    note.className = 'cn-note';
    note.textContent = message;
    body.appendChild(note);
    body.appendChild(makeLocalSiteLinks(city, ''));
    keepWindowOnPin();
  }

  function makeLocalSiteLinks(city, heading) {
    const box = document.createElement('div');
    box.className = 'cn-sites';
    if (heading) {
      const headingElement = document.createElement('h3');
      headingElement.textContent = heading;
      box.appendChild(headingElement);
    }
    for (const site of city.localSites) {
      const link = document.createElement('a');
      link.href = site.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = site.name;
      box.appendChild(link);
    }
    return box;
  }

  function howLongAgo(time) {
    const minutes = Math.round((Date.now() - time.getTime()) / 60000);
    if (minutes < 1) {
      return 'just now';
    }
    if (minutes < 60) {
      return `${minutes} min ago`;
    }
    const hours = Math.round(minutes / 60);
    if (hours < 24) {
      return `${hours} hr ago`;
    }
    const days = Math.round(hours / 24);
    if (days === 1) {
      return 'yesterday';
    }
    return `${days} days ago`;
  }

  // the city pages (city-page.js) show the same news, so they borrow these
  // Your city: the one your ZIP code is in, or else the city closest to your home spot.
  // Gives back { city, pinHead }, or null.
  function myCity(me) {
    if (!me) {
      return null;
    }
    const cities = newsPins.filter(newsPin => !newsPin.city.isLandmark);
    const byZip = window.PinsCityPage && window.PinsCityPage.cityNameForZip(me.zip);
    let found = cities.find(newsPin => newsPin.city.name === byZip);
    if (!found && Array.isArray(me.home)) {
      const [homeLat, homeLng] = me.home;
      let closestDistance = Infinity;
      for (const newsPin of cities) {
        const distance = Math.hypot(newsPin.city.lat - homeLat, newsPin.city.lng - homeLng);
        if (distance < closestDistance) {
          closestDistance = distance;
          found = newsPin;
        }
      }
    }
    return found ? { city: found.city, pinHead: found.parts.head } : null;
  }

  // the city closest to a spot, and how far it is in kilometers: { city, kilometers }, or null
  function closestCity(lat, lng) {
    let closest = null;
    for (const city of NEWS_CITIES) {
      const kilometers = kilometersApart(lat, lng, city.lat, city.lng);
      if (!closest || kilometers < closest.kilometers) {
        closest = { city, kilometers };
      }
    }
    return closest;
  }

  // the city pin closest to a spot (landmarks don't count): { city, pinHead }, or null
  function cityPinNear(lat, lng) {
    let closest = null;
    let closestKilometers = Infinity;
    for (const newsPin of newsPins) {
      if (newsPin.city.isLandmark) {
        continue;
      }
      const kilometers = kilometersApart(lat, lng, newsPin.city.lat, newsPin.city.lng);
      if (kilometers < closestKilometers) {
        closestKilometers = kilometers;
        closest = newsPin;
      }
    }
    return closest ? { city: closest.city, pinHead: closest.parts.head } : null;
  }

  // how far apart two spots are, in kilometers (on a round Earth)
  function kilometersApart(lat1, lng1, lat2, lng2) {
    const EARTH_RADIUS_KM = 6371;
    const toRadians = Math.PI / 180;
    const latChange = (lat2 - lat1) * toRadians;
    const lngChange = (lng2 - lng1) * toRadians;
    const halfChord = Math.sin(latChange / 2) ** 2 +
      Math.cos(lat1 * toRadians) * Math.cos(lat2 * toRadians) * Math.sin(lngChange / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(halfChord));
  }

  // every city with a pin (not landmarks): { name, label, lat, lng }, for the event feed
  function allCities() {
    return NEWS_CITIES.filter(city => !city.isLandmark).map(city => ({
      name: city.name,
      label: city.label || city.name,
      lat: city.lat,
      lng: city.lng
    }));
  }

  /* ---------- the city page's news, in four parts ----------
     - Breaking news: police, fire, crashes, storms, closures and other alerts from the last day
     - Local headlines: the stations' own news (loadHeadlines above)
     - Traffic & roads: crashes, closures, lanes, detours, roadwork and VDOT / FDOT notices
     - Community announcements: the city's government, schools, libraries and parks
     Breaking news, traffic and community come from Google News searches for the city (read through
     rss2json like the stations' feeds). Each search names the state, and only stories that mention
     the city or its area are kept, so a Norfolk in another state doesn't get mixed in. */
  const SECTION_STORIES = 5;        // stories shown in each part
  const BREAKING_FROM_LAST_HOURS = 24;
  // the wider area a city's news often names instead of the city itself
  const AREA_OF_CITY = {
    Norfolk: 'Hampton Roads',
    'Virginia Beach': 'Hampton Roads',
    Chesapeake: 'Hampton Roads',
    Portsmouth: 'Hampton Roads',
    Suffolk: 'Hampton Roads',
    Hampton: 'Hampton Roads',
    'Newport News': 'Hampton Roads',
    Arlington: 'Northern Virginia',
    Alexandria: 'Northern Virginia',
    Richmond: 'Central Virginia',
    Roanoke: 'Roanoke Valley',
    Lynchburg: 'Central Virginia',
    Miami: 'South Florida',
    'Fort Lauderdale': 'South Florida',
    Orlando: 'Central Florida',
    Tampa: 'Tampa Bay',
    'St. Petersburg': 'Tampa Bay',
    Jacksonville: 'First Coast',
    Tallahassee: 'Big Bend',
    'Panama City': 'Emerald Coast',
    Destin: 'Emerald Coast',
    Pensacola: 'Emerald Coast',
    Gainesville: 'North Central Florida',
    'Fort Myers': 'Southwest Florida',
    Naples: 'Southwest Florida',
    'Florida Keys': 'Monroe County'
  };
  // not news: obituaries, job ads, betting, and "watch the 6 p.m. news" listings
  const NOT_NEWS = /obituar|funeral home|\bjobs?\b|hiring|openings|prediction|\bodds\b|betting|\bat \d{1,2}(:\d\d)? ?[ap]\.?m\.?\s*$|^watch\b|^live:/i;
  const BREAKING_WORDS = /breaking|police|fire|shooting|shot|stabbing|crash|killed|dies|dead|injured|emergency|alert|warning|evacuat|missing|closed|closure|storm|flood|tornado|hurricane|outage|lockdown|arrest|charged/i;
  // (not plain "road": "Sewells Point Road" or "Hampton Roads" in a crime story isn't traffic news)
  const TRAFFIC_WORDS = /traffic|crash|\broad ?(closure|closed|work|construction)|roads? (closed|closing|reopen)|roadway|\blanes?\b|detour|bridge|tunnel|interstate|\bi-\d+|highway|vdot|fdot|paving|commute|toll|express lanes|\bramp\b|interchange|wreck|overturned|backup|delays?\b/i;
  const CRIME_WORDS = /shoot|shot\b|stab|homicide|murder|robbery|gunman/i;
  const COMMUNITY_WORDS = /council|school board|public schools|library|parks|recreation|volunteer|festival|parade|community|neighborhood|town hall|announces|grant|public meeting|cleanup|food drive|donat|museum|celebrat|opening|ribbon|holiday (schedule|closures)|city hall|mayor/i;

  function googleNewsFeed(name, searchWords) {
    const address = 'https://news.google.com/rss/search?q=' + encodeURIComponent(searchWords) +
      '&hl=en-US&gl=US&ceid=US:en';
    return { name, url: address, fromGoogleNews: true };
  }

  function topicFeedsFor(city) {
    const state = STATE_NAMES[city.state] || city.state;
    const name = city.name;
    const quoted = `"${name}"`;
    // (two searches a city: the feed reader only takes a few new searches a day from one connection)
    return {
      traffic: googleNewsFeed('Traffic', `${quoted} ${state} (traffic OR crash OR "road closure" OR lanes OR detour OR roadwork OR VDOT OR FDOT OR bridge OR interstate) when:3d`),
      community: googleNewsFeed('Community', `("City of ${name}" OR "${name} City Council" OR "${name} Public Library" OR "${name} Public Schools" OR "${name} Parks" OR "${name} community") ${state} when:7d`)
    };
  }

  // a Google News headline ends with " - Source": the source goes where the station's name goes
  function tidyGoogleStory(story) {
    const dash = story.title.lastIndexOf(' - ');
    if (dash > 20) {
      story.source = story.title.slice(dash + 3).trim();
      story.title = story.title.slice(0, dash).trim();
    }
    // Google's "summary" is just the headline and source again
    story.summary = '';
    return story;
  }

  function mentionsCityOrArea(story, city) {
    const words = (story.title + ' ' + story.summary).toLowerCase();
    const area = AREA_OF_CITY[city.name];
    return words.includes(city.name.toLowerCase()) || Boolean(area && words.includes(area.toLowerCase()));
  }

  // each search is remembered for a while, so opening a city page again doesn't ask again
  const TOPIC_KEPT_MINUTES = 10;
  const topicsLoaded = new Map(); // search address → { at, stories }
  async function loadTopic(feed, city) {
    const kept = topicsLoaded.get(feed.url);
    if (kept && Date.now() - kept.at < TOPIC_KEPT_MINUTES * 60 * 1000) return kept.stories;
    const stories = await loadFeed(feed);
    const chosen = stories
      .map(tidyGoogleStory)
      .filter(story => !NOT_NEWS.test(story.title) && mentionsCityOrArea(story, city))
      .sort((first, second) => timeOf(second) - timeOf(first));
    topicsLoaded.set(feed.url, { at: Date.now(), stories: chosen });
    return chosen;
  }

  // the searches go out a moment apart (the feed reader turns away many at once)
  const SEARCH_GAP_MS = 350;
  function loadTopicAfter(waitMs, feed, city) {
    return new Promise(resolve => setTimeout(resolve, waitMs)).then(() => loadTopic(feed, city));
  }

  // the same story told by two stations: kept once (by the first words of the headline)
  function storyKey(story) {
    return story.title.toLowerCase().replace(/[^a-z0-9 ]/g, '').slice(0, 50);
  }

  // the words that matter in a headline (longer than 3 letters)
  function mainWords(story) {
    return new Set(story.title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(word => word.length > 3));
  }
  const SAME_STORY_SHARE = 0.5; // headlines sharing half their main words tell the same story

  function sameStory(first, second) {
    let shared = 0;
    for (const word of first) {
      if (second.has(word)) shared++;
    }
    const smaller = Math.min(first.size, second.size) || 1;
    return shared / smaller >= SAME_STORY_SHARE;
  }

  // taken: the stories already shown in another part ({ keys, wordSets }), so none shows twice
  function takeNew(stories, taken, howMany, keep) {
    const chosen = [];
    for (const story of stories) {
      if (chosen.length === howMany) break;
      const key = storyKey(story);
      if (taken.keys.has(key)) continue;
      if (keep && !keep(story)) continue;
      const words = mainWords(story);
      const toldAlready = taken.wordSets.some(otherWords => sameStory(words, otherWords));
      if (toldAlready) continue;
      taken.keys.add(key);
      taken.wordSets.push(words);
      chosen.push(story);
    }
    return chosen;
  }

  // all four parts for a city: { breaking, local, traffic, community } (any part can be empty)
  async function loadNewsSections(city) {
    const feeds = topicFeedsFor(city);
    const [localAnswer, trafficAnswer, communityAnswer] = await Promise.allSettled([
      loadHeadlines(city),
      loadTopicAfter(SEARCH_GAP_MS, feeds.traffic, city),
      loadTopicAfter(SEARCH_GAP_MS * 2, feeds.community, city)
    ]);
    const nothingLoaded = [localAnswer, trafficAnswer, communityAnswer]
      .every(answer => answer.status !== 'fulfilled');
    if (nothingLoaded) throw new Error('None of the news loaded');
    const local = localAnswer.status === 'fulfilled' ? localAnswer.value : [];
    const searched = answer => (answer.status === 'fulfilled' ? answer.value : []);
    const recentEnough = Date.now() - BREAKING_FROM_LAST_HOURS * 60 * 60 * 1000;
    const isRecent = story => story.publishedAt && story.publishedAt.getTime() >= recentEnough;
    const taken = { keys: new Set(), wordSets: [] };
    const newestFirst = (first, second) => timeOf(second) - timeOf(first);
    const isTraffic = story => TRAFFIC_WORDS.test(story.title) && !CRIME_WORDS.test(story.title);
    // traffic first (so a crash on the interstate goes here, not under breaking):
    // the search, plus the stations' own road stories
    const trafficCandidates = searched(trafficAnswer).concat(local.filter(isTraffic)).sort(newestFirst);
    const traffic = takeNew(trafficCandidates, taken, SECTION_STORIES, isTraffic);
    // breaking: the stations' alert stories from the last day (plus any the searches found)
    const everything = local.concat(searched(trafficAnswer), searched(communityAnswer)).sort(newestFirst);
    const breaking = takeNew(everything, taken, SECTION_STORIES,
      story => isRecent(story) && BREAKING_WORDS.test(story.title));
    // community: the search, plus the stations' stories about the city's council, schools, parks...
    const isCommunity = story => COMMUNITY_WORDS.test(story.title) && !CRIME_WORDS.test(story.title);
    const communityCandidates = searched(communityAnswer).concat(local.filter(isCommunity)).sort(newestFirst);
    const community = takeNew(communityCandidates, taken, SECTION_STORIES,
      story => !BREAKING_WORDS.test(story.title) || isCommunity(story));
    const headlines = takeNew(local, taken, HOW_MANY_HEADLINES);
    return { breaking, local: headlines, traffic, community };
  }

  window.PinsCityNews = {
    allCities,
    closestCity,
    cityPinNear,
    loadHeadlines,
    loadNewsSections,
    makeHeadlineRow,
    makeLocalSiteLinks,
    backToSmallWindow,
    myCity
  };

  waitForMap();
})();

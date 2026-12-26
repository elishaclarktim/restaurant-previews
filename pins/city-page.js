/* city-page.js: a city's own page, like a group page for the whole city.
   Tapping a city pin opens its small window first, like a profile card (see city-news.js). In a
   city that has a page (Norfolk, for now), the widen button there opens this big page: it grows
   out of the small window and fills the screen the way a widened profile does (the side bar
   stays showing). Its shrink button takes it back to the small window; its ✕ closes it into the pin.
   At the top, under the city's name: Top pins this week, the 10 pins (videos and pictures)
   posted in the city this week with the most likes, ranked 1 to 10. Tap one and it opens full
   screen; swipe up for the next one.
   Then, in this order:
   - The city's local news (the same headlines as the news window, from city-news.js).
   - Top restaurants, voted by locals (one vote each a month, and you can change it).
   - The city board: posts from people who live there (questions, tips, heads-ups, events).
   A red dot on the News or Board tab (and heading) means there's something you haven't seen yet.
   It goes away once you've looked at that part for a moment.

   Who can do what:
   - Locals (people whose ZIP code is in the city) can post, reply, like and vote.
   - Everyone else can read, but not post or vote.

   FOR NOW the posts, replies, vote counts and member count are samples, so you can see how a
   full page looks. Things you post, like or vote are kept in this browser only. */
(() => {
  /* ---------- the cities that have a page ---------- */
  const CITY_PAGES = {
    Norfolk: {
      fullName: 'Norfolk',
      stateName: 'Virginia',
      // Norfolk's ZIP codes: 23501 to 23529, and 23551 (the naval station)
      zipRanges: [[23501, 23529], [23551, 23551]],
      neighborhoods: [
        'Downtown', 'Ghent', 'Park Place', 'Colonial Place', 'Larchmont', 'Ocean View',
        'Wards Corner', 'Fairmount Park', 'Lafayette-Winona', 'Willoughby Spit', 'Riverview'
      ],
      sampleMemberCount: 2418
    },
    /* The other cities. ZIP codes (the first ones of each city's own post office area) decide
       who's a local. sampleMemberCount: FOR NOW, made up, like Norfolk's. */
    Richmond: {
      fullName: 'Richmond',
      stateName: 'Virginia',
      zipRanges: [[23219, 23298]],
      neighborhoods: ['Downtown', 'The Fan', 'Museum District', 'Carytown', 'Church Hill', 'Scott\'s Addition', 'Manchester', 'Northside'],
      sampleMemberCount: 1873
    },
    Miami: {
      fullName: 'Miami',
      stateName: 'Florida',
      zipRanges: [[33101, 33199]],
      neighborhoods: ['Downtown', 'Brickell', 'Wynwood', 'Little Havana', 'Coconut Grove', 'Little River', 'Edgewater', 'Overtown'],
      sampleMemberCount: 4126
    },
    Orlando: {
      fullName: 'Orlando',
      stateName: 'Florida',
      zipRanges: [[32801, 32899]],
      neighborhoods: ['Downtown', 'Thornton Park', 'College Park', 'Mills 50', 'Baldwin Park', 'Lake Nona', 'Audubon Park', 'Parramore'],
      sampleMemberCount: 2659
    },
    Tampa: {
      fullName: 'Tampa',
      stateName: 'Florida',
      zipRanges: [[33601, 33699]],
      neighborhoods: ['Downtown', 'Ybor City', 'Hyde Park', 'Seminole Heights', 'Channelside', 'Westshore', 'Davis Islands', 'Tampa Heights'],
      sampleMemberCount: 2387
    },
    Jacksonville: {
      fullName: 'Jacksonville',
      stateName: 'Florida',
      zipRanges: [[32201, 32299]],
      neighborhoods: ['Downtown', 'Riverside', 'Avondale', 'San Marco', 'Springfield', 'Murray Hill', 'Arlington', 'Southside'],
      sampleMemberCount: 1964
    },
    'Florida Keys': {
      fullName: 'Florida Keys',
      stateName: 'Florida',
      // Key Largo to Key West
      zipRanges: [[33036, 33037], [33040, 33045], [33050, 33052], [33070, 33070]],
      neighborhoods: ['Key West', 'Marathon', 'Islamorada', 'Key Largo', 'Big Pine Key', 'Tavernier'],
      sampleMemberCount: 812
    },
    "Virginia Beach": {
      fullName: "Virginia Beach",
      stateName: "Virginia",
      zipRanges: [[23450, 23467], [23479, 23479]],
      neighborhoods: ["Oceanfront", "ViBe District", "Town Center", "Chic's Beach", "Sandbridge", "Hilltop", "Kempsville", "Great Neck", "Pungo", "Shore Drive"],
      sampleMemberCount: 3287
    },
    "Chesapeake": {
      fullName: "Chesapeake",
      stateName: "Virginia",
      zipRanges: [[23320, 23328]],
      neighborhoods: ["Greenbrier", "Great Bridge", "Western Branch", "Deep Creek", "Hickory", "South Norfolk", "Indian River", "Grassfield"],
      sampleMemberCount: 1742
    },
    "Arlington": {
      fullName: "Arlington",
      stateName: "Virginia",
      zipRanges: [[22201, 22246]],
      neighborhoods: ["Rosslyn", "Clarendon", "Ballston", "Courthouse", "Crystal City", "Pentagon City", "Shirlington", "Columbia Pike", "Virginia Square"],
      sampleMemberCount: 2956
    },
    "Newport News": {
      fullName: "Newport News",
      stateName: "Virginia",
      zipRanges: [[23601, 23612], [23628, 23628]],
      neighborhoods: ["City Center", "Hilton Village", "Port Warwick", "Denbigh", "Kiln Creek", "Hidenwood", "Downtown", "Lee Hall"],
      sampleMemberCount: 1611
    },
    "Alexandria": {
      fullName: "Alexandria",
      stateName: "Virginia",
      zipRanges: [[22301, 22336]],
      neighborhoods: ["Old Town", "Del Ray", "Carlyle", "Rosemont", "Potomac Yard", "Parker-Gray", "West End", "Seminary Hill"],
      sampleMemberCount: 2208
    },
    "Hampton": {
      fullName: "Hampton",
      stateName: "Virginia",
      zipRanges: [[23630, 23630], [23651, 23651], [23661, 23681]],
      neighborhoods: ["Downtown", "Phoebus", "Buckroe", "Fox Hill", "Wythe", "Coliseum Central", "Fort Monroe", "Willow Oaks"],
      sampleMemberCount: 1489
    },
    "Roanoke": {
      fullName: "Roanoke",
      stateName: "Virginia",
      zipRanges: [[24001, 24040]],
      neighborhoods: ["Downtown", "Grandin Village", "Old Southwest", "Wasena", "Raleigh Court", "South Roanoke", "Gainsboro", "Williamson Road"],
      sampleMemberCount: 1356
    },
    "Portsmouth": {
      fullName: "Portsmouth",
      stateName: "Virginia",
      zipRanges: [[23701, 23709]],
      neighborhoods: ["Olde Towne", "Park View", "Port Norfolk", "Cradock", "Churchland", "Westhaven", "Midtown", "Hodges Manor"],
      sampleMemberCount: 1127
    },
    "Suffolk": {
      fullName: "Suffolk",
      stateName: "Virginia",
      zipRanges: [[23432, 23439]],
      neighborhoods: ["Downtown", "North Suffolk", "Harbour View", "Driver", "Whaleyville", "Chuckatuck", "Holland"],
      sampleMemberCount: 964
    },
    "Lynchburg": {
      fullName: "Lynchburg",
      stateName: "Virginia",
      zipRanges: [[24501, 24515]],
      neighborhoods: ["Downtown", "Rivermont", "Boonsboro", "Wyndhurst", "Fort Hill", "Diamond Hill", "Peakland", "Daniel's Hill"],
      sampleMemberCount: 1043
    },
    "Fort Lauderdale": {
      fullName: "Fort Lauderdale",
      stateName: "Florida",
      zipRanges: [[33301, 33340]],
      neighborhoods: ["Las Olas", "Victoria Park", "Flagler Village", "Rio Vista", "Coral Ridge", "Galt Ocean Mile", "Sailboat Bend", "Harbor Beach"],
      sampleMemberCount: 2741
    },
    "St. Petersburg": {
      fullName: "St. Petersburg",
      stateName: "Florida",
      zipRanges: [[33701, 33747]],
      neighborhoods: ["Downtown", "Old Northeast", "Kenwood", "Grand Central", "Edge District", "Crescent Lake", "Old Southeast", "Warehouse Arts District"],
      sampleMemberCount: 2384
    },
    "Tallahassee": {
      fullName: "Tallahassee",
      stateName: "Florida",
      zipRanges: [[32301, 32399]],
      neighborhoods: ["Midtown", "Downtown", "CollegeTown", "Frenchtown", "Lafayette Park", "Killearn", "Southwood", "Myers Park"],
      sampleMemberCount: 1932
    },
    "Panama City": {
      fullName: "Panama City",
      stateName: "Florida",
      zipRanges: [[32401, 32417]],
      neighborhoods: ["Downtown", "St. Andrews", "Panama City Beach", "Lynn Haven", "Cove", "Callaway", "Pier Park", "Thomas Drive"],
      sampleMemberCount: 1544
    },
    "Gainesville": {
      fullName: "Gainesville",
      stateName: "Florida",
      zipRanges: [[32601, 32614], [32627, 32627], [32635, 32635], [32641, 32641], [32653, 32653]],
      neighborhoods: ["Downtown", "Midtown", "Duckpond", "Butler Plaza", "Haile Plantation", "Springhill", "Duck Pond", "Westside"],
      sampleMemberCount: 2387
    },
    "Pensacola": {
      fullName: "Pensacola",
      stateName: "Florida",
      zipRanges: [[32501, 32534], [32559, 32559], [32561, 32561]],
      neighborhoods: ["Downtown", "East Hill", "North Hill", "Seville", "Pensacola Beach", "Cordova Park", "Perdido Key", "Warrington"],
      sampleMemberCount: 1897
    },
    "Fort Myers": {
      fullName: "Fort Myers",
      stateName: "Florida",
      zipRanges: [[33901, 33919], [33965, 33967], [33994, 33994]],
      neighborhoods: ["River District", "McGregor", "Fort Myers Beach", "Gateway", "Whiskey Creek", "Dunbar", "Cypress Lake", "Iona"],
      sampleMemberCount: 1763
    },
    "Naples": {
      fullName: "Naples",
      stateName: "Florida",
      zipRanges: [[34101, 34120]],
      neighborhoods: ["Old Naples", "Fifth Avenue South", "Third Street South", "Vanderbilt Beach", "Park Shore", "Pelican Bay", "East Naples", "North Naples"],
      sampleMemberCount: 1318
    },
    "Destin": {
      fullName: "Destin",
      stateName: "Florida",
      zipRanges: [[32540, 32541], [32550, 32550]],
      neighborhoods: ["Destin Harbor", "Crab Island", "Holiday Isle", "Miramar Beach", "Henderson Beach", "Kelly Plantation", "Sandestin", "Okaloosa Island"],
      sampleMemberCount: 1121
    }
  };

  // the kinds of posts, with the color of their tag
  // the town square's kinds of posts (plural: the name on its filter button)
  const POST_KINDS = {
    question: { label: 'Question', plural: 'Questions', color: '#4d9fff' },
    tip: { label: 'Recommendation', plural: 'Recommendations', color: '#3ddc97' },
    headsUp: { label: 'Announcement', plural: 'Announcements', color: '#ffb020' },
    event: { label: 'Upcoming event', plural: 'Events', color: '#b45cff' },
    lostFound: { label: 'Lost & found', plural: 'Lost & found', color: '#ff5c7a' },
    discussion: { label: 'Discussion', plural: 'Discussions', color: '#2ec5d3' }
  };

  /* ---------- sample posts (FOR NOW, so the page looks lived in) ----------
     minutesAgo: how long ago it was posted (counted from when the page opens). */
  const SAMPLE_POSTS = {
    Norfolk: [
      {
        id: 'sample-1',
        name: 'Maya Robinson',
        neighborhood: 'Ghent',
        kind: 'question',
        minutesAgo: 12,
        text: 'Family is in town this weekend. Where can we get a good brunch without a 45 minute wait? Bonus points if it’s walkable from Colley Ave.',
        likes: 24,
        replies: [
          { name: 'Chris Delgado', neighborhood: 'Park Place', minutesAgo: 9, text: 'Go right when they open. Anywhere on Colley gets packed after 10:30 on Saturdays.' },
          { name: 'Aisha Patel', neighborhood: 'Ghent', minutesAgo: 6, text: 'Second this. Also Sunday is way calmer than Saturday.' }
        ]
      },
      {
        id: 'sample-2',
        name: 'Darnell Williams',
        neighborhood: 'Ocean View',
        kind: 'headsUp',
        minutesAgo: 38,
        text: 'Sunrise over the bay was unreal this morning. Water is freezing but the beach is almost empty if you want a quiet walk before the holidays get crazy.',
        likes: 61,
        replies: [
          { name: 'Kelly Tran', neighborhood: 'Willoughby Spit', minutesAgo: 30, text: 'Saw it too! Best one all month.' }
        ]
      },
      {
        id: 'sample-3',
        name: 'Priya Shah',
        neighborhood: 'Downtown',
        kind: 'event',
        minutesAgo: 95,
        text: 'The holiday lights downtown are still up. Walked Granby St last night with hot chocolate and it was honestly perfect. Go before they come down after New Year’s.',
        likes: 88,
        replies: []
      },
      {
        id: 'sample-4',
        name: 'Elena Garcia',
        neighborhood: 'Wards Corner',
        kind: 'lostFound',
        minutesAgo: 140,
        text: 'LOST CAT: gray tabby named Biscuit, green collar, very friendly. Last seen near Little Creek Rd last night. Please message me if you see him!',
        likes: 45,
        replies: [
          { name: 'Tom Keller', neighborhood: 'Wards Corner', minutesAgo: 120, text: 'Sharing with my street. Hope he turns up!' },
          { name: 'Elena Garcia', neighborhood: 'Wards Corner', minutesAgo: 20, text: 'UPDATE: he’s home!! Thank you all so much 🧡' }
        ]
      },
      {
        id: 'sample-5',
        name: 'Marcus Bell',
        neighborhood: 'Colonial Place',
        kind: 'question',
        minutesAgo: 260,
        text: 'Anyone have a dog walker they love around Colonial Place or Riverview? Mine just moved away and my pup is not happy about it.',
        likes: 12,
        replies: [
          { name: 'Jasmine Lee', neighborhood: 'Riverview', minutesAgo: 230, text: 'I’ll message you, mine is great and does our whole block.' }
        ]
      },
      {
        id: 'sample-6',
        name: 'Jasmine Lee',
        neighborhood: 'Riverview',
        kind: 'tip',
        minutesAgo: 410,
        text: 'Shoutout to the guy at the little hardware store near ODU who spent 20 minutes helping me fix a leaky faucet for free. Support the small shops, y’all.',
        likes: 73,
        replies: []
      },
      {
        id: 'sample-7',
        name: 'Ben Carter',
        neighborhood: 'Larchmont',
        kind: 'headsUp',
        minutesAgo: 600,
        text: 'Road work on Hampton Blvd near the university has one lane closed again. Leave a few extra minutes if you’re heading toward the base in the morning.',
        likes: 29,
        replies: []
      }
    ],
    Richmond: [
      {
        id: 'rva-1', name: 'Tasha Greene', neighborhood: 'The Fan', kind: 'question', minutesAgo: 18,
        text: 'Best place to watch the sunset this week? Thinking Libby Hill but open to something new.',
        likes: 31,
        replies: [
          { name: 'Kevin Moss', neighborhood: 'Church Hill', minutesAgo: 12, text: 'Libby Hill is the move. Get there 20 min early, it fills up.' },
          { name: 'Rosa Alvarez', neighborhood: 'Manchester', minutesAgo: 7, text: 'Floodwall walk in Manchester is underrated for it too.' }
        ]
      },
      {
        id: 'rva-2', name: 'Jordan Pike', neighborhood: 'Scott\'s Addition', kind: 'tip', minutesAgo: 75,
        text: 'If you haven’t tried the brewery crawl in Scott’s Addition on a weekday, do it. No lines, and half the taprooms have food trucks out front.',
        likes: 54, replies: []
      },
      {
        id: 'rva-3', name: 'Imani Brooks', neighborhood: 'Museum District', kind: 'event', minutesAgo: 160,
        text: 'VMFA is free and the sculpture garden is gorgeous right now. Great rainy day plan too.',
        likes: 67,
        replies: [ { name: 'Sam Ortiz', neighborhood: 'Carytown', minutesAgo: 140, text: 'And the café there is solid. Go hungry.' } ]
      },
      {
        id: 'rva-4', name: 'Luis Herrera', neighborhood: 'Northside', kind: 'headsUp', minutesAgo: 300,
        text: 'Heads up, the Lee Bridge has one lane closed heading south. Traffic was backed up to Belvidere this morning.',
        likes: 22, replies: []
      },
      {
        id: 'rva-5', name: 'Nina Park', neighborhood: 'Carytown', kind: 'lostFound', minutesAgo: 520,
        text: 'Found a set of keys with a blue VCU lanyard on Cary St near the Byrd Theatre. Message me to describe the keychain.',
        likes: 15, replies: []
      }
    ],
    Miami: [
      {
        id: 'mia-1', name: 'Daniela Ruiz', neighborhood: 'Little Havana', kind: 'tip', minutesAgo: 22,
        text: 'Cafecito and a pastelito from the ventanita on Calle Ocho before work is undefeated. Two bucks and you’re a new person.',
        likes: 92,
        replies: [ { name: 'Andre Joseph', neighborhood: 'Little River', minutesAgo: 15, text: 'Facts. Guava and cheese every time.' } ]
      },
      {
        id: 'mia-2', name: 'Chris Navarro', neighborhood: 'Brickell', kind: 'question', minutesAgo: 64,
        text: 'Moving to Brickell next month. Is it worth having a car or can I get by on the Metromover and scooters?',
        likes: 28,
        replies: [
          { name: 'Valeria Soto', neighborhood: 'Edgewater', minutesAgo: 50, text: 'You can get by in Brickell for sure. Anything west you’ll want a car.' }
        ]
      },
      {
        id: 'mia-3', name: 'Marco Bianchi', neighborhood: 'Wynwood', kind: 'event', minutesAgo: 190,
        text: 'New murals went up at the Wynwood Walls this week. Some of the best ones in years. Go early before it gets packed.',
        likes: 140, replies: []
      },
      {
        id: 'mia-4', name: 'Keisha Laurent', neighborhood: 'Coconut Grove', kind: 'headsUp', minutesAgo: 340,
        text: 'King tide this weekend. Expect flooding on the low streets in the Grove and on Brickell Bay Dr. Don’t park in the usual spots.',
        likes: 47, replies: []
      },
      {
        id: 'mia-5', name: 'Tony Reyes', neighborhood: 'Overtown', kind: 'question', minutesAgo: 610,
        text: 'Anyone know a good barber near Overtown that takes walk-ins on Sundays?',
        likes: 9, replies: []
      }
    ],
    Orlando: [
      {
        id: 'orl-1', name: 'Brianna Cole', neighborhood: 'Thornton Park', kind: 'tip', minutesAgo: 30,
        text: 'Sunday farmers market at Lake Eola is back in full swing. Grab a coffee and do the loop around the lake after.',
        likes: 58,
        replies: [ { name: 'Ethan Wu', neighborhood: 'Downtown', minutesAgo: 20, text: 'And say hi to the swans, they run the place.' } ]
      },
      {
        id: 'orl-2', name: 'Carlos Medina', neighborhood: 'Mills 50', kind: 'question', minutesAgo: 85,
        text: 'Best pho in Mills 50? Every friend I ask gives me a different answer lol.',
        likes: 41,
        replies: [
          { name: 'Linh Tran', neighborhood: 'Mills 50', minutesAgo: 70, text: 'That’s because they’re all good. Start at the top of Colonial and work your way down.' }
        ]
      },
      {
        id: 'orl-3', name: 'Rachel Kim', neighborhood: 'College Park', kind: 'event', minutesAgo: 200,
        text: 'Outdoor movie night at Leu Gardens this Friday. Bring a blanket and bug spray.',
        likes: 36, replies: []
      },
      {
        id: 'orl-4', name: 'DeShawn Harris', neighborhood: 'Parramore', kind: 'headsUp', minutesAgo: 380,
        text: 'Magic game tonight, so downtown parking near the arena is going to be rough after 5. Take SunRail or Lynx if you can.',
        likes: 25, replies: []
      },
      {
        id: 'orl-5', name: 'Hannah Lewis', neighborhood: 'Baldwin Park', kind: 'lostFound', minutesAgo: 700,
        text: 'LOST DOG: small white terrier mix named Pepper, pink collar, near Lake Baldwin. Very shy, please don’t chase her. Call if you see her!',
        likes: 63,
        replies: [ { name: 'Hannah Lewis', neighborhood: 'Baldwin Park', minutesAgo: 90, text: 'UPDATE: Pepper is home safe. Thank you everyone!' } ]
      }
    ],
    Tampa: [
      {
        id: 'tpa-1', name: 'Gabriel Santos', neighborhood: 'Ybor City', kind: 'tip', minutesAgo: 26,
        text: 'Cuban sandwich at La Segunda in Ybor, still warm from the bakery. That’s the whole post.',
        likes: 104,
        replies: [ { name: 'Megan Ross', neighborhood: 'Seminole Heights', minutesAgo: 14, text: 'With a café con leche. Non-negotiable.' } ]
      },
      {
        id: 'tpa-2', name: 'Olivia Grant', neighborhood: 'Hyde Park', kind: 'question', minutesAgo: 90,
        text: 'Running group for Bayshore on weekday mornings? Looking for something around 6am, any pace.',
        likes: 33,
        replies: [ { name: 'Jamal Reed', neighborhood: 'Davis Islands', minutesAgo: 60, text: 'There’s a big one that meets at the south end Tuesdays and Thursdays. I’ll send you the link.' } ]
      },
      {
        id: 'tpa-3', name: 'Ava Martinez', neighborhood: 'Channelside', kind: 'event', minutesAgo: 210,
        text: 'Riverwalk is all lit up for the holidays. Walked from Sparkman Wharf to Armature Works and it was beautiful.',
        likes: 77, replies: []
      },
      {
        id: 'tpa-4', name: 'Ryan Patel', neighborhood: 'Westshore', kind: 'headsUp', minutesAgo: 360,
        text: 'I-275 near Westshore is down to two lanes overnight all week for construction. Plan around it if you’re heading to the airport.',
        likes: 21, replies: []
      },
      {
        id: 'tpa-5', name: 'Leah Johnson', neighborhood: 'Tampa Heights', kind: 'question', minutesAgo: 640,
        text: 'Who has the best brunch patio in Tampa Heights? Want somewhere dog friendly.',
        likes: 18, replies: []
      }
    ],
    Jacksonville: [
      {
        id: 'jax-1', name: 'Tyler Brooks', neighborhood: 'Riverside', kind: 'tip', minutesAgo: 35,
        text: 'Riverside Arts Market under the Fuller Warren Bridge every Saturday. Local food, music, and you can watch the river the whole time.',
        likes: 49,
        replies: [ { name: 'Amber White', neighborhood: 'Avondale', minutesAgo: 25, text: 'Best way to spend a Saturday morning in Jax.' } ]
      },
      {
        id: 'jax-2', name: 'Marcus Green', neighborhood: 'San Marco', kind: 'question', minutesAgo: 100,
        text: 'Where’s everyone watching the Jaguars game Sunday if you don’t have tickets? Want a spot with a big crowd.',
        likes: 37, replies: []
      },
      {
        id: 'jax-3', name: 'Sofia Rivera', neighborhood: 'Downtown', kind: 'event', minutesAgo: 230,
        text: 'Friendship Fountain lights up at night again and it’s so pretty. Walked the Southbank Riverwalk after dinner.',
        likes: 64, replies: []
      },
      {
        id: 'jax-4', name: 'Derek Hall', neighborhood: 'Arlington', kind: 'headsUp', minutesAgo: 400,
        text: 'Mathews Bridge has lane closures this week. Hart Bridge was a lot faster this morning.',
        likes: 19, replies: []
      },
      {
        id: 'jax-5', name: 'Brooke Adams', neighborhood: 'Murray Hill', kind: 'lostFound', minutesAgo: 680,
        text: 'Found an orange cat with a bell collar hanging around Edgewood Ave. Super friendly, clearly someone’s baby. Message me!',
        likes: 26, replies: []
      }
    ],
    'Florida Keys': [
      {
        id: 'keys-1', name: 'Jake Morrison', neighborhood: 'Key West', kind: 'tip', minutesAgo: 40,
        text: 'Skip the crowds at Mallory Square and watch the sunset from Fort Zachary Taylor instead. Way calmer and you can actually swim after.',
        likes: 81,
        replies: [ { name: 'Carla Diaz', neighborhood: 'Key West', minutesAgo: 30, text: 'Locals’ secret. Bring snorkel gear!' } ]
      },
      {
        id: 'keys-2', name: 'Paula Gomez', neighborhood: 'Islamorada', kind: 'question', minutesAgo: 110,
        text: 'Anyone have a good fishing charter in Islamorada for beginners? Taking my dad for his birthday.',
        likes: 22, replies: []
      },
      {
        id: 'keys-3', name: 'Will Turner', neighborhood: 'Marathon', kind: 'event', minutesAgo: 250,
        text: 'Turtle Hospital in Marathon just released two green sea turtles back into the ocean this morning. So cool to watch.',
        likes: 118, replies: []
      },
      {
        id: 'keys-4', name: 'Nicole Price', neighborhood: 'Big Pine Key', kind: 'headsUp', minutesAgo: 420,
        text: 'Slow down on Big Pine. Saw three Key deer by the road near the light tonight.',
        likes: 57, replies: []
      },
      {
        id: 'keys-5', name: 'Sean Ward', neighborhood: 'Key Largo', kind: 'question', minutesAgo: 700,
        text: 'How’s the visibility at the reef this week? Thinking about diving Molasses on Saturday.',
        likes: 14,
        replies: [ { name: 'Erin Shaw', neighborhood: 'Tavernier', minutesAgo: 500, text: 'Was out Thursday, maybe 40 feet. Pretty good!' } ]
      }
    ],
    "Virginia Beach": [
      {
        id: "vb-1", name: "Ashley Monroe", neighborhood: "Chic's Beach", kind: "question", minutesAgo: 22,
        text: "Where do locals actually park for the Oceanfront in summer without paying $30? Asking for my sanity.",
        likes: 41,
        replies: [{ name: "Derek Hall", neighborhood: "Hilltop", minutesAgo: 15, text: "Get there before 9 and the 40th St lot still has room. Or bike it." }, { name: "Nia Carter", neighborhood: "Oceanfront", minutesAgo: 9, text: "The trolley from the Convention Center lot is cheap and easy." }]
      },
      {
        id: "vb-2", name: "Brandon Lee", neighborhood: "ViBe District", kind: "tip", minutesAgo: 80,
        text: "Esoteric in the ViBe District does a brunch that people still sleep on. Go before the weekend crowd finds out.",
        likes: 57,
        replies: []
      },
      {
        id: "vb-3", name: "Monica Shah", neighborhood: "Sandbridge", kind: "headsUp", minutesAgo: 190,
        text: "Rip current warning out at Sandbridge today. Lifeguards are flagging it red, keep the kids close.",
        likes: 88,
        replies: [{ name: "Chris Ortiz", neighborhood: "Sandbridge", minutesAgo: 170, text: "Can confirm, water was pulling hard this morning." }]
      },
      {
        id: "vb-4", name: "Jalen Price", neighborhood: "Town Center", kind: "event", minutesAgo: 420,
        text: "Free outdoor movie at Town Center this Friday. Bring a chair, food trucks start at 6.",
        likes: 64,
        replies: []
      },
      {
        id: "vb-5", name: "Kayla Brooks", neighborhood: "Great Neck", kind: "discussion", minutesAgo: 900,
        text: "Hot take: First Landing beats the Oceanfront for a beach day every single time. Change my mind.",
        likes: 73,
        replies: [{ name: "Owen Fisher", neighborhood: "Kempsville", minutesAgo: 860, text: "No crowds, trails, and the sunset over the bay. You win." }]
      }
    ],
    "Chesapeake": [
      {
        id: "chs-1", name: "Tiana Ross", neighborhood: "Great Bridge", kind: "question", minutesAgo: 30,
        text: "Is the Great Bridge bridge still opening on the hour for boats? Got stuck twice this week.",
        likes: 36,
        replies: [{ name: "Mike Dalton", neighborhood: "Hickory", minutesAgo: 20, text: "Yep, on the hour during the day. Leave 10 minutes early." }]
      },
      {
        id: "chs-2", name: "Andre Wallace", neighborhood: "Greenbrier", kind: "tip", minutesAgo: 110,
        text: "Northwest River Park has canoe rentals again. Super calm water, great with kids.",
        likes: 44,
        replies: []
      },
      {
        id: "chs-3", name: "Laura Kim", neighborhood: "Western Branch", kind: "lostFound", minutesAgo: 260,
        text: "Found a gray tabby with a blue collar near Western Branch library. No tag. Holding him inside for now.",
        likes: 59,
        replies: [{ name: "Becca Hughes", neighborhood: "Western Branch", minutesAgo: 230, text: "Shared to the neighborhood page for you!" }]
      },
      {
        id: "chs-4", name: "Darnell Fox", neighborhood: "Deep Creek", kind: "event", minutesAgo: 600,
        text: "Chesapeake Jubilee planning meeting this Thursday at City Park. They need volunteers this year.",
        likes: 27,
        replies: []
      }
    ],
    "Arlington": [
      {
        id: "arl-1", name: "Priya Raman", neighborhood: "Clarendon", kind: "question", minutesAgo: 14,
        text: "Best happy hour in Clarendon that isn’t packed by 5:30? Need somewhere to actually talk.",
        likes: 52,
        replies: [{ name: "Ben Sullivan", neighborhood: "Courthouse", minutesAgo: 8, text: "Walk 10 min to Courthouse. Way calmer and same prices." }]
      },
      {
        id: "arl-2", name: "Grace Liu", neighborhood: "Shirlington", kind: "tip", minutesAgo: 95,
        text: "The Four Mile Run trail from Shirlington is the best run in the county. Flat, shaded, and it hooks into the W&OD.",
        likes: 61,
        replies: []
      },
      {
        id: "arl-3", name: "Omar Haddad", neighborhood: "Crystal City", kind: "headsUp", minutesAgo: 220,
        text: "Metro is single-tracking on the Blue/Yellow lines through Crystal City this weekend. Plan for 20 min waits.",
        likes: 94,
        replies: [{ name: "Ellie Grant", neighborhood: "Pentagon City", minutesAgo: 200, text: "Thank you, was about to head to National." }]
      },
      {
        id: "arl-4", name: "Hannah Webb", neighborhood: "Ballston", kind: "event", minutesAgo: 500,
        text: "Farmers market at Ballston Quarter Saturday morning. The peach guy is back.",
        likes: 38,
        replies: []
      },
      {
        id: "arl-5", name: "Marcus Bell", neighborhood: "Columbia Pike", kind: "discussion", minutesAgo: 1100,
        text: "What does everyone want to see in the old Pike storefronts? I’d kill for a real bakery.",
        likes: 47,
        replies: [{ name: "Grace Liu", neighborhood: "Shirlington", minutesAgo: 1000, text: "A bakery and a bookstore. That’s all I ask." }]
      }
    ],
    "Newport News": [
      {
        id: "nn-1", name: "Shayla Moore", neighborhood: "Hilton Village", kind: "question", minutesAgo: 26,
        text: "Any good coffee shops in Hilton Village to work from? Need wifi and outlets.",
        likes: 33,
        replies: [{ name: "Ryan Ellis", neighborhood: "Hidenwood", minutesAgo: 18, text: "The little one on Warwick by the library, plenty of outlets." }]
      },
      {
        id: "nn-2", name: "Victor Nguyen", neighborhood: "City Center", kind: "tip", minutesAgo: 140,
        text: "The Noland Trail around Mariners’ Lake is 5 miles of shade. Perfect for a hot day.",
        likes: 58,
        replies: []
      },
      {
        id: "nn-3", name: "Tasha Reid", neighborhood: "Denbigh", kind: "headsUp", minutesAgo: 310,
        text: "Jefferson Ave is down to one lane by Denbigh Blvd for paving all week.",
        likes: 41,
        replies: []
      },
      {
        id: "nn-4", name: "Isaiah Brown", neighborhood: "Port Warwick", kind: "event", minutesAgo: 700,
        text: "Port Warwick art show on the square this Sunday. Local painters and live music.",
        likes: 29,
        replies: [{ name: "Shayla Moore", neighborhood: "Hilton Village", minutesAgo: 650, text: "Went last year, it’s such a nice afternoon." }]
      }
    ],
    "Alexandria": [
      {
        id: "alx-1", name: "Claire Donovan", neighborhood: "Del Ray", kind: "question", minutesAgo: 19,
        text: "Best spot for a quiet dinner on Mount Vernon Ave? Anniversary this weekend.",
        likes: 44,
        replies: [{ name: "Sam Patel", neighborhood: "Rosemont", minutesAgo: 11, text: "Call ahead anywhere on the Avenue Friday, it fills fast." }]
      },
      {
        id: "alx-2", name: "Jamal Turner", neighborhood: "Old Town", kind: "tip", minutesAgo: 120,
        text: "Take the water taxi from Old Town to National Harbor once. Cheap, fast, and the view back at the city is great.",
        likes: 63,
        replies: []
      },
      {
        id: "alx-3", name: "Rachel Moss", neighborhood: "Potomac Yard", kind: "headsUp", minutesAgo: 280,
        text: "Route 1 by Potomac Yard has a lane closed tonight for Metro work. Use Jeff Davis or the parkway.",
        likes: 37,
        replies: []
      },
      {
        id: "alx-4", name: "Ethan Ward", neighborhood: "Parker-Gray", kind: "lostFound", minutesAgo: 640,
        text: "Lost a black wallet near King St Metro this morning. Reward if found, no questions.",
        likes: 22,
        replies: [{ name: "Claire Donovan", neighborhood: "Del Ray", minutesAgo: 600, text: "Check with the station manager, they hold stuff for a day." }]
      }
    ],
    "Hampton": [
      {
        id: "hpt-1", name: "Keon Wright", neighborhood: "Phoebus", kind: "question", minutesAgo: 28,
        text: "Who has the best crab cakes in Hampton? I keep hearing different answers.",
        likes: 47,
        replies: [{ name: "Denise Harper", neighborhood: "Buckroe", minutesAgo: 19, text: "Anywhere down by the water in downtown. Ask what came in that day." }]
      },
      {
        id: "hpt-2", name: "Lena Brooks", neighborhood: "Fort Monroe", kind: "tip", minutesAgo: 130,
        text: "Sunrise walk around Fort Monroe’s seawall is the most peaceful hour in Hampton Roads.",
        likes: 55,
        replies: []
      },
      {
        id: "hpt-3", name: "Tony Russo", neighborhood: "Coliseum Central", kind: "headsUp", minutesAgo: 350,
        text: "Big backup on Mercury Blvd near the coliseum tonight. Concert traffic.",
        likes: 33,
        replies: []
      },
      {
        id: "hpt-4", name: "Aisha Grant", neighborhood: "Downtown", kind: "event", minutesAgo: 720,
        text: "Blackbeard Festival planning is starting up. They want vendors and pirate volunteers 🏴‍☠️",
        likes: 39,
        replies: [{ name: "Keon Wright", neighborhood: "Phoebus", minutesAgo: 690, text: "Signing up as a pirate, no shame." }]
      }
    ],
    "Roanoke": [
      {
        id: "roa-1", name: "Wesley Carter", neighborhood: "Grandin Village", kind: "question", minutesAgo: 24,
        text: "Which Blue Ridge Parkway overlook is best for sunset this time of year? Want something close to town.",
        likes: 51,
        replies: [{ name: "Molly Jenkins", neighborhood: "South Roanoke", minutesAgo: 15, text: "Roanoke River Overlook. Ten minutes from downtown and it faces west." }]
      },
      {
        id: "roa-2", name: "Dana Price", neighborhood: "Downtown", kind: "tip", minutesAgo: 105,
        text: "The Roanoke River Greenway from Wasena Park to downtown is perfect for a morning bike ride.",
        likes: 49,
        replies: []
      },
      {
        id: "roa-3", name: "Luis Herrera", neighborhood: "Old Southwest", kind: "headsUp", minutesAgo: 290,
        text: "Mill Mountain road up to the Star is closed for repairs till Friday. Hike up from the greenway instead.",
        likes: 44,
        replies: []
      },
      {
        id: "roa-4", name: "Beth Collins", neighborhood: "Raleigh Court", kind: "event", minutesAgo: 650,
        text: "Grandin Theatre is doing a classic movie night Thursday. Tickets are like five bucks.",
        likes: 37,
        replies: [{ name: "Wesley Carter", neighborhood: "Grandin Village", minutesAgo: 610, text: "Love that place. The popcorn is legit." }]
      }
    ],
    "Portsmouth": [
      {
        id: "pts-1", name: "Jasmine Hill", neighborhood: "Olde Towne", kind: "question", minutesAgo: 31,
        text: "Is the pedestrian ferry to Norfolk running late on weekends now? Want to do dinner across the river.",
        likes: 38,
        replies: [{ name: "Carl Jennings", neighborhood: "Park View", minutesAgo: 21, text: "Runs till about midnight Fri and Sat. Easiest date night ever." }]
      },
      {
        id: "pts-2", name: "Ray Edwards", neighborhood: "Churchland", kind: "tip", minutesAgo: 150,
        text: "Olde Towne’s High Street has a ton of new spots. Walk it on a Friday night, it’s alive.",
        likes: 46,
        replies: []
      },
      {
        id: "pts-3", name: "Vanessa Cole", neighborhood: "Cradock", kind: "headsUp", minutesAgo: 320,
        text: "Downtown Tunnel is closing overnight this week. Take the High Rise or the MLK.",
        likes: 52,
        replies: []
      },
      {
        id: "pts-4", name: "Gary Simmons", neighborhood: "Port Norfolk", kind: "event", minutesAgo: 680,
        text: "Concert at the Portsmouth pavilion Saturday. Lawn seats are the move.",
        likes: 34,
        replies: [{ name: "Jasmine Hill", neighborhood: "Olde Towne", minutesAgo: 640, text: "Bringing a blanket and walking over!" }]
      }
    ],
    "Suffolk": [
      {
        id: "sfk-1", name: "Hailey Turner", neighborhood: "Harbour View", kind: "question", minutesAgo: 33,
        text: "Where’s good for a family dinner in Harbour View that isn’t a chain?",
        likes: 29,
        replies: [{ name: "Paul Riddick", neighborhood: "Driver", minutesAgo: 24, text: "Drive 10 minutes out to Driver. Small town spots, huge plates." }]
      },
      {
        id: "sfk-2", name: "Corey Banks", neighborhood: "Downtown", kind: "tip", minutesAgo: 160,
        text: "Lone Star Lakes Park is so underrated. Trails, fishing and almost nobody there on weekdays.",
        likes: 38,
        replies: []
      },
      {
        id: "sfk-3", name: "Megan Shaw", neighborhood: "Chuckatuck", kind: "headsUp", minutesAgo: 340,
        text: "Route 10 has a crash cleanup by Chuckatuck right now. Expect delays.",
        likes: 31,
        replies: []
      },
      {
        id: "sfk-4", name: "Dennis Ward", neighborhood: "Downtown", kind: "event", minutesAgo: 760,
        text: "Suffolk Peanut Fest is coming up. They still need parade volunteers 🥜",
        likes: 42,
        replies: [{ name: "Hailey Turner", neighborhood: "Harbour View", minutesAgo: 720, text: "Peanut Fest is the best weekend of the year here." }]
      }
    ],
    "Lynchburg": [
      {
        id: "lyn-1", name: "Sophie Grant", neighborhood: "Rivermont", kind: "question", minutesAgo: 27,
        text: "Any good spots downtown for live music on a Thursday? Just moved here.",
        likes: 34,
        replies: [{ name: "Nate Wilson", neighborhood: "Fort Hill", minutesAgo: 16, text: "Welcome! Check the bars on Main and Jefferson, there’s almost always a band." }]
      },
      {
        id: "lyn-2", name: "Tara Mills", neighborhood: "Downtown", kind: "tip", minutesAgo: 115,
        text: "Blackwater Creek trail from downtown is gorgeous. Old railroad bridge, creek the whole way.",
        likes: 48,
        replies: []
      },
      {
        id: "lyn-3", name: "Kevin Hart", neighborhood: "Wyndhurst", kind: "headsUp", minutesAgo: 300,
        text: "Wards Road is backed up past the mall, college move-in weekend. Avoid it if you can.",
        likes: 39,
        replies: []
      },
      {
        id: "lyn-4", name: "Lydia Chen", neighborhood: "Boonsboro", kind: "event", minutesAgo: 700,
        text: "Community Market has a holiday craft fair Saturday. Lots of local makers.",
        likes: 31,
        replies: [{ name: "Sophie Grant", neighborhood: "Rivermont", minutesAgo: 660, text: "Going! Need gifts anyway." }]
      }
    ],
    "Fort Lauderdale": [
      {
        id: "ftl-1", name: "Daniela Ruiz", neighborhood: "Victoria Park", kind: "question", minutesAgo: 16,
        text: "Water taxi or Brightline to get to Miami for a day trip? Never done either.",
        likes: 49,
        replies: [{ name: "Jordan Price", neighborhood: "Flagler Village", minutesAgo: 9, text: "Brightline from downtown is 30 minutes and super clean. Water taxi is for a slow fun day here." }]
      },
      {
        id: "ftl-2", name: "Marco Bianchi", neighborhood: "Las Olas", kind: "tip", minutesAgo: 90,
        text: "Las Olas on a Sunday morning before 10 is the best it gets. Coffee, no crowds, and you can actually park.",
        likes: 57,
        replies: []
      },
      {
        id: "ftl-3", name: "Kim Taylor", neighborhood: "Galt Ocean Mile", kind: "headsUp", minutesAgo: 240,
        text: "Sargassum is heavy on the beach up by Galt this week. Better swimming down south.",
        likes: 63,
        replies: []
      },
      {
        id: "ftl-4", name: "Andre Joseph", neighborhood: "Flagler Village", kind: "event", minutesAgo: 560,
        text: "FAT Village art walk is the last Saturday of the month. Galleries open late with live music.",
        likes: 41,
        replies: [{ name: "Daniela Ruiz", neighborhood: "Victoria Park", minutesAgo: 520, text: "Love it, always the best people watching." }]
      }
    ],
    "St. Petersburg": [
      {
        id: "stp-1", name: "Olivia Grant", neighborhood: "Old Northeast", kind: "question", minutesAgo: 21,
        text: "Best murals walk in St. Pete? Want to take my parents around this weekend.",
        likes: 45,
        replies: [{ name: "Diego Ramos", neighborhood: "Edge District", minutesAgo: 12, text: "Start in the Edge District and walk to Central Ave. There’s a free map at the library." }]
      },
      {
        id: "stp-2", name: "Ken Watanabe", neighborhood: "Kenwood", kind: "tip", minutesAgo: 100,
        text: "The St. Pete Pier at sunset, then walk to the Saturday Morning Market spot for coffee the next day. Perfect weekend.",
        likes: 52,
        replies: []
      },
      {
        id: "stp-3", name: "Nora Fields", neighborhood: "Old Southeast", kind: "headsUp", minutesAgo: 270,
        text: "Red tide reported near the beaches this week. Pass-a-Grille was rough yesterday.",
        likes: 71,
        replies: []
      },
      {
        id: "stp-4", name: "Sam Carter", neighborhood: "Grand Central", kind: "event", minutesAgo: 620,
        text: "Second Saturday art walk this weekend. Warehouse district studios are all open.",
        likes: 36,
        replies: [{ name: "Olivia Grant", neighborhood: "Old Northeast", minutesAgo: 590, text: "Perfect timing, bringing the parents." }]
      }
    ],
    "Tallahassee": [
      {
        id: "tlh-1", name: "Mia Thompson", neighborhood: "CollegeTown", kind: "question", minutesAgo: 23,
        text: "Where do people study off campus that isn’t packed? Library is chaos during finals.",
        likes: 40,
        replies: [{ name: "Jake Morales", neighborhood: "Midtown", minutesAgo: 14, text: "The coffee shops in Midtown are calm before noon." }]
      },
      {
        id: "tlh-2", name: "Grace Allen", neighborhood: "Myers Park", kind: "tip", minutesAgo: 125,
        text: "Cascades Park has free concerts some weekends. Bring a blanket and grab food from the food trucks.",
        likes: 51,
        replies: []
      },
      {
        id: "tlh-3", name: "Derrick Owens", neighborhood: "Downtown", kind: "headsUp", minutesAgo: 300,
        text: "Session is starting, so downtown parking around the Capitol is impossible for the next few weeks.",
        likes: 47,
        replies: []
      },
      {
        id: "tlh-4", name: "Leah Kim", neighborhood: "Killearn", kind: "event", minutesAgo: 650,
        text: "Lake Ella has a night market Friday. Local food, art and music around the lake.",
        likes: 34,
        replies: [{ name: "Mia Thompson", neighborhood: "CollegeTown", minutesAgo: 610, text: "Lake Ella at night is the best." }]
      }
    ],
    "Panama City": [
      {
        id: "pcy-1", name: "Kendra Lowe", neighborhood: "St. Andrews", kind: "question", minutesAgo: 21,
        text: "Where do locals get fresh shrimp around here? Not the tourist spots on the strip.",
        likes: 39,
        replies: [{ name: "Wade Collins", neighborhood: "Cove", minutesAgo: 13, text: "The docks in St. Andrews in the morning. Ask what came in." }]
      },
      {
        id: "pcy-2", name: "Brianna Fox", neighborhood: "Panama City Beach", kind: "tip", minutesAgo: 110,
        text: "Shell Island shuttle from the state park is worth it. Clearest water you will see all year.",
        likes: 62,
        replies: []
      },
      {
        id: "pcy-3", name: "Marcus Hale", neighborhood: "Thomas Drive", kind: "headsUp", minutesAgo: 260,
        text: "Double red flags on the beach today. Water is closed, please keep everyone out.",
        likes: 91,
        replies: [{ name: "Kendra Lowe", neighborhood: "St. Andrews", minutesAgo: 240, text: "Saw the lifeguards pulling people in this morning. Not worth it." }]
      },
      {
        id: "pcy-4", name: "Tasha Green", neighborhood: "Pier Park", kind: "event", minutesAgo: 600,
        text: "Beach Ball Drop at Pier Park on New Year’s Eve. Early drop at 8 for the kids.",
        likes: 47,
        replies: []
      }
    ],
    "Gainesville": [
      {
        id: "gnv-1", name: "Caleb Ortiz", neighborhood: "Midtown", kind: "question", minutesAgo: 18,
        text: "Best spot to watch the game if you didn’t get tickets? Somewhere with a good crowd.",
        likes: 48,
        replies: [{ name: "Jordan Webb", neighborhood: "Downtown", minutesAgo: 10, text: "Midtown on game day, any of them. Get there early." }]
      },
      {
        id: "gnv-2", name: "Hannah Price", neighborhood: "Duckpond", kind: "tip", minutesAgo: 95,
        text: "Paynes Prairie overlook at sunrise. Saw wild horses and bison this morning. Ten minutes from downtown.",
        likes: 71,
        replies: []
      },
      {
        id: "gnv-3", name: "Devin Moore", neighborhood: "Butler Plaza", kind: "headsUp", minutesAgo: 240,
        text: "Archer Road is backed up by the hospital again. Take SW 20th if you can.",
        likes: 38,
        replies: []
      },
      {
        id: "gnv-4", name: "Lily Chen", neighborhood: "Haile Plantation", kind: "event", minutesAgo: 520,
        text: "Downtown Countdown at Bo Diddley Plaza for New Year’s. Fireworks at Depot Park first.",
        likes: 42,
        replies: [{ name: "Hannah Price", neighborhood: "Duckpond", minutesAgo: 500, text: "Depot Park fireworks then downtown is the move." }]
      }
    ],
    "Pensacola": [
      {
        id: "pns-1", name: "Erin Walsh", neighborhood: "East Hill", kind: "question", minutesAgo: 25,
        text: "Any good brunch in East Hill that takes reservations? Parents in town this weekend.",
        likes: 35,
        replies: [{ name: "Ty Daniels", neighborhood: "North Hill", minutesAgo: 16, text: "Call ahead anywhere on 12th Ave, they all fill up by 10." }]
      },
      {
        id: "pns-2", name: "Ty Daniels", neighborhood: "North Hill", kind: "tip", minutesAgo: 120,
        text: "Blue Angels practice season is coming. Bring a chair to the museum flight line early.",
        likes: 83,
        replies: []
      },
      {
        id: "pns-3", name: "Monique Hart", neighborhood: "Pensacola Beach", kind: "headsUp", minutesAgo: 300,
        text: "Bob Sikes Bridge traffic is crawling this evening. Leave the beach early or wait it out.",
        likes: 44,
        replies: []
      },
      {
        id: "pns-4", name: "Sam Rivera", neighborhood: "Downtown", kind: "event", minutesAgo: 650,
        text: "Palafox Market Saturday morning. Local honey guy is back!",
        likes: 39,
        replies: [{ name: "Erin Walsh", neighborhood: "East Hill", minutesAgo: 610, text: "Best part of the weekend." }]
      }
    ],
    "Fort Myers": [
      {
        id: "fmy-1", name: "Rachel Burke", neighborhood: "McGregor", kind: "question", minutesAgo: 20,
        text: "Who has the best grouper sandwich in town? Settle this for my in-laws.",
        likes: 46,
        replies: [{ name: "Andre Lopez", neighborhood: "Iona", minutesAgo: 12, text: "Anywhere on the water at the beach. Ask for it blackened." }]
      },
      {
        id: "fmy-2", name: "Andre Lopez", neighborhood: "Iona", kind: "tip", minutesAgo: 115,
        text: "Lakes Park is perfect for a morning walk, and the kids love the train ride.",
        likes: 52,
        replies: []
      },
      {
        id: "fmy-3", name: "Megan Shaw", neighborhood: "Gateway", kind: "headsUp", minutesAgo: 280,
        text: "I-75 is backed up at Colonial again. Take Six Mile Cypress.",
        likes: 41,
        replies: []
      },
      {
        id: "fmy-4", name: "Chris Bell", neighborhood: "River District", kind: "event", minutesAgo: 600,
        text: "Edison Festival of Light parade is in February. Grab your spot on the route early.",
        likes: 37,
        replies: [{ name: "Rachel Burke", neighborhood: "McGregor", minutesAgo: 560, text: "The night parade is the best one in Florida." }]
      }
    ],
    "Naples": [
      {
        id: "nap-1", name: "Olivia Grant", neighborhood: "Old Naples", kind: "question", minutesAgo: 22,
        text: "Quietest beach access in Old Naples for sunset? The pier gets packed.",
        likes: 41,
        replies: [{ name: "Henry Walsh", neighborhood: "Park Shore", minutesAgo: 14, text: "Any of the numbered avenue accesses south of the pier." }]
      },
      {
        id: "nap-2", name: "Henry Walsh", neighborhood: "Park Shore", kind: "tip", minutesAgo: 105,
        text: "Naples Botanical Garden on a weekday morning, almost nobody there.",
        likes: 49,
        replies: []
      },
      {
        id: "nap-3", name: "Dana Cruz", neighborhood: "East Naples", kind: "headsUp", minutesAgo: 270,
        text: "US 41 is slow by Fifth Ave tonight, the restaurants are packed.",
        likes: 30,
        replies: []
      }
    ],
    "Destin": [
      {
        id: "dst-1", name: "Ashlyn Reese", neighborhood: "Destin Harbor", kind: "question", minutesAgo: 19,
        text: "Is Crab Island worth it in winter or just a summer thing?",
        likes: 34,
        replies: [{ name: "Tom Becker", neighborhood: "Okaloosa Island", minutesAgo: 12, text: "Summer thing. Winter is for the harbor boardwalk and fishing." }]
      },
      {
        id: "dst-2", name: "Tom Becker", neighborhood: "Okaloosa Island", kind: "tip", minutesAgo: 120,
        text: "Henderson Beach State Park has the quietest sand in town. Parking is easy before 10.",
        likes: 46,
        replies: []
      },
      {
        id: "dst-3", name: "Gina Shaw", neighborhood: "Miramar Beach", kind: "headsUp", minutesAgo: 290,
        text: "Highway 98 is backed up at the Destin bridge again. Give yourself extra time.",
        likes: 33,
        replies: []
      }
    ]
  };

  /* A sample post that arrives a little while after you open the page (the first time only),
     so you can see the board's red dot come on. After it arrives, it stays on the board. */
  const ARRIVES_AFTER_SECONDS = 20;
  const LATE_SAMPLE_POST = {
    Norfolk: {
      id: 'sample-late-1',
      name: 'Keisha Moore',
      neighborhood: 'Fairmount Park',
      kind: 'headsUp',
      text: 'Power just flickered on our block near Fairmount Park. Anyone else? Lights are back on but the traffic light at the corner is blinking.',
      likes: 3,
      replies: []
    }
  };

  /* ---------- pins posted around the city (FOR NOW, samples) ----------
     Each pin is a video or a picture someone posted from a spot in the city.
     The videos are the app's sample clips (credits from place-videos.js); the pictures are real
     photos of each city from Wikimedia Commons (credits below, in PHOTO_CREDITS).
     minutesAgo: how long ago it was posted. likes: how many likes it has (not counting yours). */
  const SAMPLE_PINS = {
    Norfolk: [
      { id: 'pin-wisconsin', media: 'photo', src: 'img/places/norfolk-uss-wisconsin.jpg', name: 'Marcus Bell', neighborhood: 'Colonial Place', place: 'Battleship Wisconsin', caption: 'She looks unreal on a calm morning. Nauticus never gets old.', minutesAgo: 1500, likes: 412 },
      { id: 'pin-sunset', media: 'video', src: 'img/videos/sunset.mp4', name: 'Priya Shah', neighborhood: 'Downtown', place: 'Town Point Park', caption: 'Sunset over the Elizabeth River never misses', minutesAgo: 180, likes: 245 },
      { id: 'pin-tides', media: 'photo', src: 'img/places/norfolk-harbor-park-night.jpg', name: 'Chris Delgado', neighborhood: 'Park Place', place: 'Harbor Park', caption: 'Tides game with the crew. Best $10 night in the city ⚾', minutesAgo: 2900, likes: 318 },
      { id: 'pin-fountain', media: 'photo', src: 'img/places/norfolk-botanical-fountain.jpg', name: 'Aisha Patel', neighborhood: 'Ghent', place: 'Norfolk Botanical Garden', caption: 'Found my new favorite spot to read', minutesAgo: 4300, likes: 201 },
      { id: 'pin-surf', media: 'video', src: 'img/videos/surf.mp4', name: 'Darnell Williams', neighborhood: 'Ocean View', place: 'Ocean View Beach', caption: 'The bay was NOT playing today 🌊', minutesAgo: 25, likes: 132 },
      { id: 'pin-east-beach', media: 'photo', src: 'img/places/norfolk-ocean-view-east-beach.jpg', name: 'Kelly Tran', neighborhood: 'Willoughby Spit', place: 'East Beach', caption: 'Quiet beach day before the cold really hits', minutesAgo: 3600, likes: 149 },
      { id: 'pin-stockley', media: 'photo', src: 'img/places/norfolk-stockley-gardens.jpg', name: 'Jasmine Lee', neighborhood: 'Riverview', place: 'Stockley Gardens', caption: 'Ghent in the fall hits different 🍂', minutesAgo: 5200, likes: 176 },
      { id: 'pin-waves', media: 'video', src: 'img/videos/waves1.mp4', name: 'Kelly Tran', neighborhood: 'Willoughby Spit', place: 'Willoughby Spit', caption: 'Windy walk on the Spit this morning. Worth it.', minutesAgo: 420, likes: 87 },
      { id: 'pin-chrysler', media: 'photo', src: 'img/places/norfolk-chrysler-museum.jpg', name: 'Ben Carter', neighborhood: 'Larchmont', place: 'Chrysler Museum of Art', caption: 'Free admission and the glass collection is crazy. Go.', minutesAgo: 7000, likes: 95 },
      { id: 'pin-roses', media: 'photo', src: 'img/places/norfolk-botanical-rose-garden.jpg', name: 'Maya Robinson', neighborhood: 'Ghent', place: 'Norfolk Botanical Garden', caption: 'The rose garden is still holding on 🌹', minutesAgo: 8200, likes: 64 }
    ],
    Richmond: [
      { id: 'rva-pin-capitol', media: 'photo', src: 'img/places/richmond-capitol.jpg', name: 'Imani Brooks', neighborhood: 'Museum District', place: 'Virginia State Capitol', caption: 'Capitol grounds in full bloom. Jefferson really did his thing.', minutesAgo: 900, likes: 287 },
      { id: 'rva-pin-sunset', media: 'video', src: 'img/videos/sunset.mp4', name: 'Kevin Moss', neighborhood: 'Church Hill', place: 'Libby Hill Park', caption: 'The view that named the city 🌅', minutesAgo: 150, likes: 341 },
      { id: 'rva-pin-maymont', media: 'photo', src: 'img/places/richmond-maymont.jpg', name: 'Rosa Alvarez', neighborhood: 'Manchester', place: 'Maymont', caption: 'The Japanese garden at Maymont is unreal this time of year', minutesAgo: 2600, likes: 256 },
      { id: 'rva-pin-libby', media: 'photo', src: 'img/places/richmond-libby-hill.jpg', name: 'Tasha Greene', neighborhood: 'The Fan', place: 'Libby Hill', caption: 'Church Hill houses are a whole vibe', minutesAgo: 4100, likes: 132 },
      { id: 'rva-pin-carytown', media: 'photo', src: 'img/places/richmond-carytown.jpg', name: 'Sam Ortiz', neighborhood: 'Carytown', place: 'Carytown', caption: 'Saturday on Cary St. Byrd Theatre still standing strong 🎬', minutesAgo: 3300, likes: 198 },
      { id: 'rva-pin-vmfa', media: 'photo', src: 'img/places/richmond-vmfa.jpg', name: 'Nina Park', neighborhood: 'Carytown', place: 'Virginia Museum of Fine Arts', caption: 'Free, open late on weekends, and that atrium 😍', minutesAgo: 5800, likes: 174 },
      { id: 'rva-pin-skyline', media: 'photo', src: 'img/places/richmond-skyline.jpg', name: 'Jordan Pike', neighborhood: 'Scott\'s Addition', place: 'Downtown Richmond', caption: 'Blue skies downtown for once', minutesAgo: 7200, likes: 89 }
    ],
    Miami: [
      { id: 'mia-pin-south-pointe', media: 'photo', src: 'img/places/south-pointe-park-1.jpg', name: 'Keisha Laurent', neighborhood: 'Coconut Grove', place: 'South Pointe Park', caption: 'South Pointe at golden hour hits different', minutesAgo: 600, likes: 512 },
      { id: 'mia-pin-surf', media: 'video', src: 'img/videos/surf.mp4', name: 'Andre Joseph', neighborhood: 'Little River', place: 'South Beach', caption: 'Waves were actually decent today 🌊', minutesAgo: 45, likes: 388 },
      { id: 'mia-pin-wynwood', media: 'photo', src: 'img/places/wynwood-walls-1.jpg', name: 'Marco Bianchi', neighborhood: 'Wynwood', place: 'Wynwood Walls', caption: 'New favorite wall. Go see it before it changes', minutesAgo: 2000, likes: 445 },
      { id: 'mia-pin-calle-ocho', media: 'photo', src: 'img/places/calle-ocho-1.jpg', name: 'Daniela Ruiz', neighborhood: 'Little Havana', place: 'Calle Ocho', caption: 'Rooster check on Calle Ocho 🐓', minutesAgo: 3000, likes: 301 },
      { id: 'mia-pin-lummus', media: 'photo', src: 'img/places/lummus-park-beach-2.jpg', name: 'Valeria Soto', neighborhood: 'Edgewater', place: 'Lummus Park', caption: 'Ocean Drive on a Tuesday. No crowds, no stress', minutesAgo: 4300, likes: 276 },
      { id: 'mia-pin-bayside', media: 'photo', src: 'img/places/bayside-marketplace-1.jpg', name: 'Tony Reyes', neighborhood: 'Overtown', place: 'Bayside Marketplace', caption: 'Live music at Bayside every night, free', minutesAgo: 5200, likes: 167 },
      { id: 'mia-pin-brickell', media: 'photo', src: 'img/places/brickell-city-centre-2.jpg', name: 'Chris Navarro', neighborhood: 'Brickell', place: 'Brickell City Centre', caption: 'Brickell after work is its own world', minutesAgo: 6100, likes: 149 },
      { id: 'mia-pin-waves', media: 'video', src: 'img/videos/waves1.mp4', name: 'Keisha Laurent', neighborhood: 'Coconut Grove', place: 'Key Biscayne', caption: 'Sunday reset on Key Biscayne', minutesAgo: 400, likes: 223 },
      { id: 'mia-pin-wynwood-2', media: 'photo', src: 'img/places/wynwood-walls-3.jpg', name: 'Marco Bianchi', neighborhood: 'Wynwood', place: 'Wynwood', caption: 'Every corner in Wynwood is art', minutesAgo: 8000, likes: 98 }
    ],
    Orlando: [
      { id: 'orl-pin-eola', media: 'photo', src: 'img/places/orlando-lake-eola.jpg', name: 'Brianna Cole', neighborhood: 'Thornton Park', place: 'Lake Eola Park', caption: 'Lake Eola before the storm rolled in ⛈️', minutesAgo: 700, likes: 334 },
      { id: 'orl-pin-eye', media: 'photo', src: 'img/places/orlando-icon-park.jpg', name: 'Carlos Medina', neighborhood: 'Mills 50', place: 'ICON Park', caption: 'The wheel all lit up at night. Worth the ride once', minutesAgo: 1800, likes: 289 },
      { id: 'orl-pin-sunset', media: 'video', src: 'img/videos/sunset.mp4', name: 'Rachel Kim', neighborhood: 'College Park', place: 'Lake Ivanhoe', caption: 'College Park sunsets on Lake Ivanhoe never miss', minutesAgo: 220, likes: 247 },
      { id: 'orl-pin-leu', media: 'photo', src: 'img/places/orlando-leu-gardens.jpg', name: 'Ethan Wu', neighborhood: 'Downtown', place: 'Harry P. Leu Gardens', caption: 'The old Leu House at the gardens. So peaceful out here', minutesAgo: 4200, likes: 141 }
    ],
    Tampa: [
      { id: 'tpa-pin-plant-hall', media: 'photo', src: 'img/places/tampa-plant-hall.jpg', name: 'Olivia Grant', neighborhood: 'Hyde Park', place: 'Plant Hall', caption: 'Those minarets on a blue sky day. UT has the prettiest campus', minutesAgo: 1100, likes: 402 },
      { id: 'tpa-pin-riverwalk', media: 'photo', src: 'img/places/tampa-riverwalk.jpg', name: 'Ava Martinez', neighborhood: 'Channelside', place: 'Tampa Riverwalk', caption: 'Morning walk on the Riverwalk ☕', minutesAgo: 300, likes: 318 },
      { id: 'tpa-pin-ybor', media: 'photo', src: 'img/places/tampa-ybor.jpg', name: 'Gabriel Santos', neighborhood: 'Ybor City', place: 'Ybor City', caption: '7th Ave at dusk before it gets loud', minutesAgo: 2400, likes: 296 },
      { id: 'tpa-pin-sunset', media: 'video', src: 'img/videos/sunset.mp4', name: 'Jamal Reed', neighborhood: 'Davis Islands', place: 'Davis Islands', caption: 'Davis Islands sunset with the whole crew', minutesAgo: 180, likes: 271 },
      { id: 'tpa-pin-bayshore', media: 'photo', src: 'img/places/tampa-bayshore.jpg', name: 'Olivia Grant', neighborhood: 'Hyde Park', place: 'Bayshore Boulevard', caption: 'Longest sidewalk in the world and I ran all of it (kind of)', minutesAgo: 3600, likes: 188 },
      { id: 'tpa-pin-downtown', media: 'photo', src: 'img/places/tampa-downtown.jpg', name: 'Ryan Patel', neighborhood: 'Westshore', place: 'Downtown Tampa', caption: 'Downtown catching the last light', minutesAgo: 5000, likes: 154 },
      { id: 'tpa-pin-aquarium', media: 'photo', src: 'img/places/tampa-aquarium.jpg', name: 'Leah Johnson', neighborhood: 'Tampa Heights', place: 'The Florida Aquarium', caption: 'This stingray kept coming back to say hi 😂', minutesAgo: 6400, likes: 121 }
    ],
    Jacksonville: [
      { id: 'jax-pin-bridge', media: 'photo', src: 'img/places/jacksonville-main-street-bridge.jpg', name: 'Sofia Rivera', neighborhood: 'Downtown', place: 'Main Street Bridge', caption: 'The blue bridge on a perfect day', minutesAgo: 800, likes: 344 },
      { id: 'jax-pin-skyline', media: 'photo', src: 'img/places/jacksonville-skyline.jpg', name: 'Marcus Green', neighborhood: 'San Marco', place: 'Southbank Riverwalk', caption: 'Downtown all lit up from the Southbank', minutesAgo: 1600, likes: 312 },
      { id: 'jax-pin-surf', media: 'video', src: 'img/videos/surf.mp4', name: 'Tyler Brooks', neighborhood: 'Riverside', place: 'Jacksonville Beach', caption: 'Dawn patrol at Jax Beach 🏄', minutesAgo: 60, likes: 266 },
      { id: 'jax-pin-pier', media: 'photo', src: 'img/places/jacksonville-beach-pier.jpg', name: 'Amber White', neighborhood: 'Avondale', place: 'Jacksonville Beach Pier', caption: 'Beach day in December. Florida, man', minutesAgo: 2900, likes: 231 },
      { id: 'jax-pin-fountain', media: 'photo', src: 'img/places/jacksonville-friendship-fountain.jpg', name: 'Sofia Rivera', neighborhood: 'Downtown', place: 'Friendship Fountain', caption: 'Friendship Fountain is back and better', minutesAgo: 4000, likes: 187 },
      { id: 'jax-pin-cummer', media: 'photo', src: 'img/places/jacksonville-cummer.jpg', name: 'Brooke Adams', neighborhood: 'Murray Hill', place: 'Cummer Museum of Art & Gardens', caption: 'The gardens at the Cummer are a hidden gem on the river', minutesAgo: 5500, likes: 143 },
      { id: 'jax-pin-waves', media: 'video', src: 'img/videos/waves1.mp4', name: 'Derek Hall', neighborhood: 'Arlington', place: 'Atlantic Beach', caption: 'Quiet morning in Atlantic Beach', minutesAgo: 500, likes: 96 }
    ],
    'Florida Keys': [
      { id: 'keys-pin-southernmost', media: 'photo', src: 'img/places/keys-southernmost-point.jpg', name: 'Carla Diaz', neighborhood: 'Key West', place: 'Southernmost Point', caption: '90 miles to Cuba and no line for once', minutesAgo: 900, likes: 498 },
      { id: 'keys-pin-sunset', media: 'video', src: 'img/videos/sunset.mp4', name: 'Jake Morrison', neighborhood: 'Key West', place: 'Mallory Square', caption: 'Sunset celebration never gets old 🌅', minutesAgo: 140, likes: 455 },
      { id: 'keys-pin-seven-mile', media: 'photo', src: 'img/places/keys-seven-mile-bridge.jpg', name: 'Will Turner', neighborhood: 'Marathon', place: 'Seven Mile Bridge', caption: 'Best drive in America, no debate', minutesAgo: 2200, likes: 389 },
      { id: 'keys-pin-bahia', media: 'photo', src: 'img/places/keys-bahia-honda.jpg', name: 'Nicole Price', neighborhood: 'Big Pine Key', place: 'Bahia Honda State Park', caption: 'Bahia Honda is paradise. That water 😍', minutesAgo: 3100, likes: 341 },
      { id: 'keys-pin-mallory', media: 'photo', src: 'img/places/keys-mallory-square.jpg', name: 'Jake Morrison', neighborhood: 'Key West', place: 'Mallory Square', caption: 'Bagpiper at Mallory Square was a whole show', minutesAgo: 4500, likes: 204 },
      { id: 'keys-pin-surf', media: 'video', src: 'img/videos/surf.mp4', name: 'Sean Ward', neighborhood: 'Key Largo', place: 'Key Largo', caption: 'Boat day out of Key Largo', minutesAgo: 380, likes: 178 },
      { id: 'keys-pin-duval', media: 'photo', src: 'img/places/keys-duval-street.jpg', name: 'Carla Diaz', neighborhood: 'Key West', place: 'Duval Street', caption: 'Front and Duval from up top', minutesAgo: 5900, likes: 162 },
      { id: 'keys-pin-lighthouse', media: 'photo', src: 'img/places/keys-lighthouse.jpg', name: 'Paula Gomez', neighborhood: 'Islamorada', place: 'Key West Lighthouse', caption: 'Looked straight up inside the Key West Lighthouse. 88 steps!', minutesAgo: 7000, likes: 119 },
      { id: 'keys-pin-waves', media: 'video', src: 'img/videos/waves1.mp4', name: 'Erin Shaw', neighborhood: 'Tavernier', place: 'Islamorada', caption: 'Calm water in Islamorada this morning', minutesAgo: 600, likes: 101 }
    ],
    "Virginia Beach": [
      { id: "vb-pin-virginia-beach-boardwalk", media: 'photo', src: "img/places/virginia-beach-boardwalk.jpg", name: "Nia Carter", neighborhood: "Oceanfront", place: "Virginia Beach Boardwalk", caption: "Three miles of boardwalk and I still walk the whole thing", minutesAgo: 640, likes: 412 },
      { id: "vb-pin-virginia-beach-neptune", media: 'photo', src: "img/places/virginia-beach-neptune.jpg", name: "Jalen Price", neighborhood: "Oceanfront", place: "King Neptune statue", caption: "Had to say hi to the big guy 🔱", minutesAgo: 1800, likes: 288 },
      { id: "vb-pin-virginia-beach-cape-henry", media: 'photo', src: "img/places/virginia-beach-cape-henry.jpg", name: "Owen Fisher", neighborhood: "Great Neck", place: "Cape Henry Lighthouse", caption: "Climbed all the way up. Worth every step.", minutesAgo: 3100, likes: 251 },
      { id: "vb-pin-virginia-beach-first-landing", media: 'photo', src: "img/places/virginia-beach-first-landing.jpg", name: "Kayla Brooks", neighborhood: "Great Neck", place: "First Landing State Park", caption: "Bald cypress trail on a quiet morning", minutesAgo: 4400, likes: 196 },
      { id: "vb-pin-virginia-beach-aquarium", media: 'photo', src: "img/places/virginia-beach-aquarium.jpg", name: "Monica Shah", neighborhood: "Sandbridge", place: "Virginia Aquarium", caption: "The seal pool is the best part, no debate", minutesAgo: 6200, likes: 147 },
      { id: "vb-pin-video", media: 'video', src: "img/videos/surf.mp4", name: "Derek Hall", neighborhood: "Oceanfront", place: "1st Street Jetty", caption: "Glassy little waves at the jetty this morning 🏄", minutesAgo: 120, likes: 367 }
    ],
    "Chesapeake": [
      { id: "chs-pin-chesapeake-dismal-swamp", media: 'photo', src: "img/places/chesapeake-dismal-swamp.jpg", name: "Andre Wallace", neighborhood: "Greenbrier", place: "Great Dismal Swamp", caption: "Boardwalk trail was so quiet you could hear everything", minutesAgo: 900, likes: 203 },
      { id: "chs-pin-chesapeake-canal", media: 'photo', src: "img/places/chesapeake-canal.jpg", name: "Mike Dalton", neighborhood: "Hickory", place: "Dismal Swamp Canal Trail", caption: "Biked the canal trail end to end today", minutesAgo: 2200, likes: 167 },
      { id: "chs-pin-chesapeake-great-bridge", media: 'photo', src: "img/places/chesapeake-great-bridge.jpg", name: "Tiana Ross", neighborhood: "Great Bridge", place: "Great Bridge", caption: "Sunset from the locks", minutesAgo: 3600, likes: 128 },
      { id: "chs-pin-chesapeake-northwest-river", media: 'photo', src: "img/places/chesapeake-northwest-river.jpg", name: "Laura Kim", neighborhood: "Western Branch", place: "Northwest River Park", caption: "Paddled out to the lake, zero people", minutesAgo: 5100, likes: 98 },
      { id: "chs-pin-video", media: 'video', src: "img/videos/waves1.mp4", name: "Darnell Fox", neighborhood: "Deep Creek", place: "Elizabeth River", caption: "Evening on the river ✨", minutesAgo: 300, likes: 154 }
    ],
    "Arlington": [
      { id: "arl-pin-arlington-iwo-jima", media: 'photo', src: "img/places/arlington-iwo-jima.jpg", name: "Ben Sullivan", neighborhood: "Courthouse", place: "Marine Corps War Memorial", caption: "Every time it hits different", minutesAgo: 700, likes: 389 },
      { id: "arl-pin-arlington-air-force-memorial", media: 'photo', src: "img/places/arlington-air-force-memorial.jpg", name: "Omar Haddad", neighborhood: "Crystal City", place: "Air Force Memorial", caption: "Those spires at sunset", minutesAgo: 3300, likes: 211 },
      { id: "arl-pin-arlington-rosslyn", media: 'photo', src: "img/places/arlington-rosslyn.jpg", name: "Priya Raman", neighborhood: "Clarendon", place: "Rosslyn", caption: "View of the river from the top of Rosslyn", minutesAgo: 5000, likes: 176 },
      { id: "arl-pin-video", media: 'video', src: "img/videos/sunset.mp4", name: "Ellie Grant", neighborhood: "Pentagon City", place: "Gravelly Point", caption: "Planes coming in right over our heads ✈️", minutesAgo: 260, likes: 298 }
    ],
    "Newport News": [
      { id: "nn-pin-video", media: 'video', src: "img/videos/waves1.mp4", name: "Shayla Moore", neighborhood: "Hilton Village", place: "James River", caption: "Quiet river this evening", minutesAgo: 330, likes: 131 }
    ],
    "Alexandria": [
      { id: "alx-pin-alexandria-masonic", media: 'photo', src: "img/places/alexandria-masonic.jpg", name: "Sam Patel", neighborhood: "Rosemont", place: "George Washington Masonic Memorial", caption: "Best view of the whole city up there", minutesAgo: 2300, likes: 214 },
      { id: "alx-pin-alexandria-torpedo-factory", media: 'photo', src: "img/places/alexandria-torpedo-factory.jpg", name: "Claire Donovan", neighborhood: "Del Ray", place: "Torpedo Factory Art Center", caption: "Three floors of artists working right in front of you", minutesAgo: 3700, likes: 188 },
      { id: "alx-pin-alexandria-king-street", media: 'photo', src: "img/places/alexandria-king-street.jpg", name: "Rachel Moss", neighborhood: "Potomac Yard", place: "King Street", caption: "Saturday stroll down King St", minutesAgo: 5200, likes: 143 },
      { id: "alx-pin-video", media: 'video', src: "img/videos/sunset.mp4", name: "Ethan Ward", neighborhood: "Parker-Gray", place: "Old Town Waterfront", caption: "Potomac sunset from the pier 🌅", minutesAgo: 210, likes: 256 }
    ],
    "Hampton": [
      { id: "hpt-pin-hampton-fort-monroe", media: 'photo', src: "img/places/hampton-fort-monroe.jpg", name: "Lena Brooks", neighborhood: "Fort Monroe", place: "Fort Monroe", caption: "The moat and the old walls, unreal history", minutesAgo: 900, likes: 236 },
      { id: "hpt-pin-hampton-air-space", media: 'photo', src: "img/places/hampton-air-space.jpg", name: "Tony Russo", neighborhood: "Coliseum Central", place: "Virginia Air & Space Science Center", caption: "The kids lost it at the moon rock", minutesAgo: 2600, likes: 171 },
      { id: "hpt-pin-hampton-buckroe", media: 'photo', src: "img/places/hampton-buckroe.jpg", name: "Denise Harper", neighborhood: "Buckroe", place: "Buckroe Beach", caption: "Calm bay water and no crowds", minutesAgo: 5300, likes: 118 },
      { id: "hpt-pin-video", media: 'video', src: "img/videos/waves1.mp4", name: "Keon Wright", neighborhood: "Phoebus", place: "Buckroe Beach", caption: "Bay is glass tonight", minutesAgo: 260, likes: 149 }
    ],
    "Roanoke": [
      { id: "roa-pin-roanoke-star", media: 'photo', src: "img/places/roanoke-star.jpg", name: "Molly Jenkins", neighborhood: "South Roanoke", place: "Mill Mountain Star", caption: "Star City lit up for the night ⭐", minutesAgo: 800, likes: 318 },
      { id: "roa-pin-roanoke-city-market", media: 'photo', src: "img/places/roanoke-city-market.jpg", name: "Dana Price", neighborhood: "Downtown", place: "Roanoke City Market", caption: "Saturday market haul", minutesAgo: 2200, likes: 202 },
      { id: "roa-pin-roanoke-taubman", media: 'photo', src: "img/places/roanoke-taubman.jpg", name: "Beth Collins", neighborhood: "Raleigh Court", place: "Taubman Museum of Art", caption: "That building is art by itself", minutesAgo: 3500, likes: 157 },
      { id: "roa-pin-roanoke-hotel", media: 'photo', src: "img/places/roanoke-hotel.jpg", name: "Luis Herrera", neighborhood: "Old Southwest", place: "Hotel Roanoke", caption: "Tudor vibes downtown", minutesAgo: 5000, likes: 121 },
      { id: "roa-pin-video", media: 'video', src: "img/videos/rocks.mp4", name: "Wesley Carter", neighborhood: "Grandin Village", place: "Blue Ridge Parkway", caption: "Mountains for days 🏔️", minutesAgo: 380, likes: 264 }
    ],
    "Portsmouth": [
      { id: "pts-pin-portsmouth-lightship", media: 'photo', src: "img/places/portsmouth-lightship.jpg", name: "Carl Jennings", neighborhood: "Park View", place: "Lightship Portsmouth", caption: "A whole ship you can walk through", minutesAgo: 2700, likes: 139 },
      { id: "pts-pin-portsmouth-courthouse", media: 'photo', src: "img/places/portsmouth-courthouse.jpg", name: "Vanessa Cole", neighborhood: "Cradock", place: "Portsmouth", caption: "Downtown on a perfect day", minutesAgo: 4100, likes: 103 },
      { id: "pts-pin-video", media: 'video', src: "img/videos/waves1.mp4", name: "Gary Simmons", neighborhood: "Port Norfolk", place: "Elizabeth River", caption: "Norfolk skyline from our side 🌇", minutesAgo: 240, likes: 167 }
    ],
    "Suffolk": [
      { id: "sfk-pin-video", media: 'video', src: "img/videos/sunset.mp4", name: "Hailey Turner", neighborhood: "Harbour View", place: "Nansemond River", caption: "Sunset over the Nansemond", minutesAgo: 280, likes: 112 }
    ],
    "Lynchburg": [
      { id: "lyn-pin-video", media: 'video', src: "img/videos/rocks.mp4", name: "Sophie Grant", neighborhood: "Rivermont", place: "James River", caption: "River walk after work", minutesAgo: 340, likes: 118 }
    ],
    "Fort Lauderdale": [
      { id: "ftl-pin-video", media: 'video', src: "img/videos/waves1.mp4", name: "Andre Joseph", neighborhood: "Flagler Village", place: "Fort Lauderdale Beach", caption: "Morning swim weather 🌊", minutesAgo: 180, likes: 303 }
    ],
    "St. Petersburg": [
      { id: "stp-pin-st-pete-vinoy", media: 'photo', src: "img/places/st-pete-vinoy.jpg", name: "Sam Carter", neighborhood: "Grand Central", place: "Vinoy Park", caption: "Picnic on the bay", minutesAgo: 5100, likes: 133 },
      { id: "stp-pin-video", media: 'video', src: "img/videos/sunset.mp4", name: "Diego Ramos", neighborhood: "Edge District", place: "St. Pete Pier", caption: "Sunset over Tampa Bay 🌅", minutesAgo: 200, likes: 296 }
    ],
    "Tallahassee": [
      { id: "tlh-pin-tallahassee-capitol", media: 'photo', src: "img/places/tallahassee-capitol.jpg", name: "Derrick Owens", neighborhood: "Downtown", place: "Florida State Capitol", caption: "Observation deck on the 22nd floor is free!", minutesAgo: 1000, likes: 207 },
      { id: "tlh-pin-tallahassee-old-capitol", media: 'photo', src: "img/places/tallahassee-old-capitol.jpg", name: "Grace Allen", neighborhood: "Myers Park", place: "Historic Old Capitol", caption: "Those striped awnings", minutesAgo: 2500, likes: 164 },
      { id: "tlh-pin-tallahassee-lake-ella", media: 'photo', src: "img/places/tallahassee-lake-ella.jpg", name: "Jake Morales", neighborhood: "Midtown", place: "Lake Ella", caption: "Geese, coffee and a lap around the lake", minutesAgo: 5400, likes: 112 },
      { id: "tlh-pin-video", media: 'video', src: "img/videos/sunset.mp4", name: "Mia Thompson", neighborhood: "CollegeTown", place: "Lake Ella", caption: "Golden hour at Lake Ella", minutesAgo: 220, likes: 189 }
    ],
    "Panama City": [
      { id: "pcy-pin-panama-city-st-andrews-park", media: 'photo', src: "img/places/panama-city-st-andrews-park.jpg", name: "Brianna Fox", neighborhood: "Panama City Beach", place: "St. Andrews State Park", caption: "Jetty water is so clear you can see the fish", minutesAgo: 900, likes: 274 },
      { id: "pcy-pin-panama-city-shell-island", media: 'photo', src: "img/places/panama-city-shell-island.jpg", name: "Wade Collins", neighborhood: "Cove", place: "Shell Island", caption: "Took the boat over, had the whole beach to ourselves", minutesAgo: 2400, likes: 231 },
      { id: "pcy-pin-panama-city-downtown", media: 'photo', src: "img/places/panama-city-downtown.jpg", name: "Tasha Green", neighborhood: "Downtown", place: "St. Andrews Bay", caption: "Sunset over the bay from downtown", minutesAgo: 5300, likes: 120 },
      { id: "pcy-pin-video", media: 'video', src: "img/videos/waves1.mp4", name: "Kendra Lowe", neighborhood: "Panama City Beach", place: "Panama City Beach", caption: "Emerald water today 🌊", minutesAgo: 200, likes: 302 }
    ],
    "Gainesville": [
      { id: "gnv-pin-gainesville-ben-hill-griffin", media: 'photo', src: "img/places/gainesville-ben-hill-griffin.jpg", name: "Jordan Webb", neighborhood: "Downtown", place: "Ben Hill Griffin Stadium", caption: "The Swamp on game day is something else", minutesAgo: 800, likes: 356 },
      { id: "gnv-pin-gainesville-paynes-prairie", media: 'photo', src: "img/places/gainesville-paynes-prairie.jpg", name: "Hannah Price", neighborhood: "Duckpond", place: "Paynes Prairie", caption: "Wild horses on the prairie, no zoom needed", minutesAgo: 2200, likes: 248 },
      { id: "gnv-pin-gainesville-depot-park", media: 'photo', src: "img/places/gainesville-depot-park.jpg", name: "Lily Chen", neighborhood: "Haile Plantation", place: "Depot Park", caption: "Lazy Sunday at Depot Park", minutesAgo: 3600, likes: 167 },
      { id: "gnv-pin-gainesville-devils-millhopper", media: 'photo', src: "img/places/gainesville-devils-millhopper.jpg", name: "Caleb Ortiz", neighborhood: "Midtown", place: "Devil’s Millhopper", caption: "232 steps down into a sinkhole rainforest", minutesAgo: 5100, likes: 133 },
      { id: "gnv-pin-video", media: 'video', src: "img/videos/sunset.mp4", name: "Devin Moore", neighborhood: "Butler Plaza", place: "Lake Alice", caption: "Lake Alice at golden hour, gators included 🐊", minutesAgo: 240, likes: 214 }
    ],
    "Pensacola": [
      { id: "pns-pin-pensacola-beach", media: 'photo', src: "img/places/pensacola-beach.jpg", name: "Monique Hart", neighborhood: "Pensacola Beach", place: "Pensacola Beach", caption: "Sugar white sand all the way down", minutesAgo: 700, likes: 368 },
      { id: "pns-pin-pensacola-naval-aviation-museum", media: 'photo', src: "img/places/pensacola-naval-aviation-museum.jpg", name: "Ty Daniels", neighborhood: "North Hill", place: "National Naval Aviation Museum", caption: "Hangar after hangar of planes", minutesAgo: 2000, likes: 254 },
      { id: "pns-pin-pensacola-lighthouse", media: 'photo', src: "img/places/pensacola-lighthouse.jpg", name: "Sam Rivera", neighborhood: "Downtown", place: "Pensacola Lighthouse", caption: "Up close with the giant lens at the top", minutesAgo: 3500, likes: 201 },
      { id: "pns-pin-video", media: 'video', src: "img/videos/waves1.mp4", name: "Monique Hart", neighborhood: "Pensacola Beach", place: "Pensacola Beach Gulf Pier", caption: "Dolphins off the pier this morning 🐬", minutesAgo: 180, likes: 336 }
    ],
    "Fort Myers": [
      { id: "fmy-pin-fort-myers-edison-ford", media: 'photo', src: "img/places/fort-myers-edison-ford.jpg", name: "Rachel Burke", neighborhood: "McGregor", place: "Edison and Ford Winter Estates", caption: "That giant banyan tree in the garden", minutesAgo: 800, likes: 289 },
      { id: "fmy-pin-video", media: 'video', src: "img/videos/sunset.mp4", name: "Chris Bell", neighborhood: "River District", place: "Caloosahatchee River", caption: "Sunset over the river 🌅", minutesAgo: 230, likes: 247 }
    ],
    "Naples": [
      { id: "nap-pin-naples-fifth-avenue", media: 'photo', src: "img/places/naples-fifth-avenue.jpg", name: "Dana Cruz", neighborhood: "East Naples", place: "Fifth Avenue South", caption: "St. Patrick’s Day parade on Fifth ☘️", minutesAgo: 2400, likes: 187 },
      { id: "nap-pin-naples-botanical-garden", media: 'photo', src: "img/places/naples-botanical-garden.jpg", name: "Henry Walsh", neighborhood: "Park Shore", place: "Naples Botanical Garden", caption: "The water lilies are unreal", minutesAgo: 3900, likes: 156 },
      { id: "nap-pin-video", media: 'video', src: "img/videos/sunset.mp4", name: "Olivia Grant", neighborhood: "Old Naples", place: "Naples Beach", caption: "Green flash watch 🌅", minutesAgo: 210, likes: 266 }
    ],
    "Destin": [
      { id: "dst-pin-video", media: 'video', src: "img/videos/waves1.mp4", name: "Ashlyn Reese", neighborhood: "Destin Harbor", place: "Destin", caption: "That water color though 🌊", minutesAgo: 200, likes: 284 }
    ]
  };

  // who took each picture (Wikimedia Commons), shown on the full-screen pin
  const PHOTO_CREDITS = {
    'img/places/norfolk-uss-wisconsin.jpg': { credit: 'Acroterion', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:USS_Wisconsin_Norfolk_VA1.jpg' },
    'img/places/norfolk-harbor-park-night.jpg': { credit: 'User:B', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Tides_vs_Clippers_at_Harbor_Park_at_night.jpg' },
    'img/places/norfolk-botanical-fountain.jpg': { credit: 'PumpkinSky', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Fountain_at_Norfolk_Botanical_Garden_NBG_LR.jpg' },
    'img/places/norfolk-ocean-view-east-beach.jpg': { credit: 'Ac dc 82', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Ocean_View_Norfolk_-_East_Beach.jpg' },
    'img/places/norfolk-stockley-gardens.jpg': { credit: 'Nyttend', license: 'Public domain', link: 'https://commons.wikimedia.org/wiki/File:Stockley_Gardens,_North_Ghent.jpg' },
    'img/places/norfolk-chrysler-museum.jpg': { credit: 'Gosscj', license: 'Public domain', link: 'https://commons.wikimedia.org/wiki/File:Chryslermuseum.jpg' },
    'img/places/norfolk-botanical-rose-garden.jpg': { credit: 'PumpkinSky', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Rose_Garden_-_NATO_Vista_Bridge_3_NBG_LR.jpg' },
    'img/places/richmond-maymont.jpg': { credit: 'Sdkb', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Maymont_Japanese_Garden.jpg' },
    'img/places/orlando-lake-eola.jpg': { credit: 'JER3L1337', license: 'CC BY 4.0', link: 'https://commons.wikimedia.org/wiki/File:Lake_Eola_and_Orlando_Skyline_seen_in_2024.jpg' },
    'img/places/orlando-leu-gardens.jpg': { credit: '(Ebyabe)', license: 'CC BY 2.5', link: 'https://commons.wikimedia.org/wiki/File:Orlando_Mizell-Leu_House_Hist_Dist01.jpg' },
    'img/places/tampa-ybor.jpg': { credit: 'Eric Statzer', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:7th_Avenue_in_Ybor_City_-_Eric_Statzer.jpg' },
    'img/places/tampa-bayshore.jpg': { credit: 'Ebyabe', license: 'CC BY 2.5', link: 'https://commons.wikimedia.org/wiki/File:Tampa_Bayshore_Blvd_looking_south01.jpg' },
    'img/places/jacksonville-friendship-fountain.jpg': { credit: '“Jonathan Zander (Digon3)”', license: 'CC BY-SA 3.0', link: 'https://commons.wikimedia.org/wiki/File:Jacksonville_Friendship_Fountain.jpg' },
    'img/places/keys-lighthouse.jpg': { credit: 'Acroterion', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Key_West_Lighthouse_light_FL2.jpg' },
    'img/places/richmond-libby-hill.jpg': { credit: 'RVA all day', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:HousesOnLibbyHill.JPG' },
    'img/places/richmond-vmfa.jpg': { credit: 'Sdkb', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Virginia_Museum_of_Fine_Arts_atrium.jpg' },
    'img/places/jacksonville-cummer.jpg': { credit: 'Mooeena', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Cummer_Museum_Italian_Garden_1.jpg' },
    'img/places/keys-bahia-honda.jpg': { credit: 'KimonBerlin', license: 'CC BY-SA 2.0', link: 'https://commons.wikimedia.org/wiki/File:Bahia_Honda_State_Park_(9189349800).jpg' },
    'img/places/richmond-capitol.jpg': { credit: 'Ron Cogswell', license: 'CC BY 2.0', link: 'https://commons.wikimedia.org/wiki/File:State_Capitol_of_the_Commonwealth_of_Virginia_(7358972234).jpg' },
    'img/places/richmond-carytown.jpg': { credit: 'Mojo Hand', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Carytown_VA.jpg' },
    'img/places/richmond-skyline.jpg': { credit: 'Acroterion', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Richmond_Federal_Appeals_Court_and_skyline_VA1.jpg' },
    'img/places/orlando-icon-park.jpg': { credit: 'Steveo89', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Orlando_Eye.jpg' },
    'img/places/tampa-riverwalk.jpg': { credit: 'Barbthebuilder', license: 'CC BY-SA 3.0', link: 'https://commons.wikimedia.org/wiki/File:Tampa_architectural_photos_256.jpg' },
    'img/places/tampa-plant-hall.jpg': { credit: 'Ebyabe', license: 'CC BY 2.5', link: 'https://commons.wikimedia.org/wiki/File:Old_Tampa_Bay_Hotel.jpg' },
    'img/places/tampa-aquarium.jpg': { credit: 'Coughdrop12', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Atlantic_stingray_(Hypanus_sabinus)_Florida_Aquarium.jpg' },
    'img/places/tampa-downtown.jpg': { credit: 'Alvesgaspar', license: 'CC BY-SA 3.0', link: 'https://commons.wikimedia.org/wiki/File:Tampa_Florida_November_2013-2b.jpg' },
    'img/places/jacksonville-main-street-bridge.jpg': { credit: 'DXR', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:John_T._Alsop_Jr._Bridge,_Jacksonville_FL,_Southwest_view_20160706_1.jpg' },
    'img/places/jacksonville-beach-pier.jpg': { credit: 'Olga Ernst', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Fishing_Pier,_Jacksonville_Beach_(Florida).jpg' },
    'img/places/jacksonville-skyline.jpg': { credit: 'Majonezeman', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Downtown_Jacksonville_at_night.jpg' },
    'img/places/keys-seven-mile-bridge.jpg': { credit: 'Matrek', license: 'CC BY-SA 2.5 pl', link: 'https://commons.wikimedia.org/wiki/File:Seven_Mile_Bridge,_part_of_the_Overseas_Highway.jpg' },
    'img/places/keys-southernmost-point.jpg': { credit: 'Radomianin', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Southernmost_point_buoy,_NE_view.jpg' },
    'img/places/keys-mallory-square.jpg': { credit: 'Julian Lupyan', license: 'CC0', link: 'https://commons.wikimedia.org/wiki/File:Bagpiper_on_South_Corner_of_Mallory_Square,_Key_West,_Florida.jpg' },
    'img/places/keys-duval-street.jpg': { credit: 'Julian Lupyan', license: 'CC0', link: 'https://commons.wikimedia.org/wiki/File:Buildings_on_the_Corner_of_Front_and_Duval_Street,_Key_West,_Florida.jpg' },
    'img/places/south-pointe-park-1.jpg': { credit: 'M McBey', license: 'CC BY 2.0', link: 'https://commons.wikimedia.org/wiki/File:South_Beach,_Miami22.jpg' },
    'img/places/lummus-park-beach-2.jpg': { credit: 'P. Hughes', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Miami_Beach_-_Lummus_Park_and_hotels.jpg' },
    'img/places/wynwood-walls-1.jpg': { credit: 'Phillip Pessar from Miami, USA', license: 'CC BY 2.0', link: 'https://commons.wikimedia.org/wiki/File:Wynwood_Walls_(10106520595).jpg' },
    'img/places/wynwood-walls-3.jpg': { credit: 'Dan Lundberg', license: 'CC BY-SA 2.0', link: 'https://commons.wikimedia.org/wiki/File:Wynwood_Walls_Miami_Florida_October_2013.jpg' },
    'img/places/bayside-marketplace-1.jpg': { credit: 'Sharon Hahn Darlin', license: 'CC BY 2.0', link: 'https://commons.wikimedia.org/wiki/File:Bayside,_Miami,_Florida_June_2021_-_03.jpg' },
    'img/places/brickell-city-centre-2.jpg': { credit: 'Phillip Pessar', license: 'CC BY 2.0', link: 'https://commons.wikimedia.org/wiki/File:The_Henry,_Brickell_City_Centre,_Miami,_Sept_2023.jpg' },
    'img/places/calle-ocho-1.jpg': { credit: 'Sharon Hahn Darlin', license: 'CC BY 2.0', link: 'https://commons.wikimedia.org/wiki/File:Calle_Ocho,_Little_Havana,_Miami,_Florida_2021_-_Gallo_de_Calle_Ocho.jpg' },
    "img/places/alexandria-king-street.jpg": { credit: "Ben Schumin", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Old_Town_Alexandria_from_George_Washington_Masonic_National_Memorial.jpg" },
    "img/places/alexandria-masonic.jpg": { credit: "Joe Ravi (Shutterstock iStock Dreamstime)", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Front_View_of_George_Washington_Masonic_National_Memorial.jpg" },
    "img/places/alexandria-torpedo-factory.jpg": { credit: "Beyond My Ken", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:2021_Torpedo_Factory_Art_Center,_105_North_Union_Street,_Alexandria.jpg" },
    "img/places/arlington-air-force-memorial.jpg": { credit: "APK", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:United_States_Air_Force_Memorial_-_February_2022_-_5.jpg" },
    "img/places/arlington-iwo-jima.jpg": { credit: "Famartin", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:2018-10-31_15_25_21_The_west_side_of_the_Marine_Corps_War_Memorial_in_Arlington_County,_Virginia.jpg" },
    "img/places/arlington-rosslyn.jpg": { credit: "Pi.1415926535", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Rosslyn_aerial_view,_September_2018.JPG" },
    "img/places/chesapeake-canal.jpg": { credit: "US Army Corps of Engineers, photographer not specified", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:Great_Dismal_Swamp_Canal.jpg" },
    "img/places/chesapeake-dismal-swamp.jpg": { credit: "U.S. Fish and Wildlife Service Northeast Region", license: "CC BY 2.0", link: "https://commons.wikimedia.org/wiki/File:Photo_of_the_Week_-_Great_Dismal_Swamp_National_Wildlife_Refuge_(VA)_(4578425529).jpg" },
    "img/places/chesapeake-great-bridge.jpg": { credit: "U.S. Army Corps of Engineers Norfolk District from United States", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:Great_Bridge_open_for_ship_-_Chesapeake,_Virginia_(2008).jpg" },
    "img/places/chesapeake-northwest-river.jpg": { credit: "McCIrishman", license: "CC BY 4.0", link: "https://commons.wikimedia.org/wiki/File:Waterfalls_at_the_Yellowknife_River_Delta.jpg" },
    "img/places/hampton-air-space.jpg": { credit: "NASA Langley Research Center", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:Virginia_Air_and_Space_Center.jpg" },
    "img/places/hampton-buckroe.jpg": { credit: "The original uploader was William Grimes at English Wikipedia.", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:BuckroeBeachLight.jpg" },
    "img/places/hampton-fort-monroe.jpg": { credit: "Wikimedia Commons", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:Fort_Monroe_Aerial.jpg" },
    "img/places/portsmouth-courthouse.jpg": { credit: "U.S. Navy photo", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:US_Navy_030820-N-9851B-011_Tug_boats_guide_USS_Harry_S._Truman_(CVN_75)_up_the_Elizabeth_River,_past_Portsmouth_landmarks.jpg" },
    "img/places/portsmouth-lightship.jpg": { credit: "William J. Grimes", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:A_Light_Named_Portsmouth.jpg" },
    "img/places/roanoke-city-market.jpg": { credit: "Nolanwebb", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:RoanokeCityMarketAbove.jpg" },
    "img/places/roanoke-hotel.jpg": { credit: "Dstewart21", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Hotel_Roanoke_Front_Entrance.jpg" },
    "img/places/roanoke-star.jpg": { credit: "Ben Schumin", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Roanoke_star.jpg" },
    "img/places/roanoke-taubman.jpg": { credit: "O Palsson", license: "CC BY 2.0", link: "https://commons.wikimedia.org/wiki/File:Taubman_Museum_of_Art.jpg" },
    "img/places/st-pete-vinoy.jpg": { credit: "Elisa.rolle", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Historic_Vinoy_Park_Hotel,_St._Petersburgh,_FL.jpg" },
    "img/places/tallahassee-capitol.jpg": { credit: "DXR", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Old_and_New_Florida_State_Capitol,_Tallahassee,_East_view_20160711_1.jpg" },
    "img/places/tallahassee-lake-ella.jpg": { credit: "Tim Ross", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:06-09-29_LkElla.jpg" },
    "img/places/tallahassee-old-capitol.jpg": { credit: "DXR", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Old_and_New_Florida_State_Capitol,_Tallahassee,_East_view_20160711_1.jpg" },
    "img/places/virginia-beach-aquarium.jpg": { credit: "Rlevse", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:VirginiaAquariumEntrance.jpg" },
    "img/places/virginia-beach-boardwalk.jpg": { credit: "Greyfiveys", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Virginia_Beach_Boardwalk_-_October_9,_2022.jpg" },
    "img/places/virginia-beach-cape-henry.jpg": { credit: "PumpkinSky", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Cape_Henry_Lighthouses_(1881_left,_1792_right).jpg" },
    "img/places/virginia-beach-first-landing.jpg": { credit: "vastateparksstaff", license: "CC BY 2.0", link: "https://commons.wikimedia.org/wiki/File:Grounds_of_First_Landing_State_Park_85.jpg" },
    "img/places/virginia-beach-neptune.jpg": { credit: "Laura A. Macaluso, Ph.D.", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:King_Neptune,_Virginia_Beach.jpg" },
    "img/places/fort-myers-edison-ford.jpg": { credit: "No machine-readable author provided. Cornellrockey04 assumed (based on copyright", license: "CC BY-SA 2.5", link: "https://commons.wikimedia.org/wiki/File:Moonlight_Garden,_Edison_and_Ford_Winter_Estates,_Fort_Myers,_Florida.JPG" },
    "img/places/gainesville-ben-hill-griffin.jpg": { credit: "Suiseiseki", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Ben_Hill_Griffin_Stadium_panorama.jpg" },
    "img/places/gainesville-depot-park.jpg": { credit: "Michael Barera", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Gainesville_June_2017_02_(Depot_Park).jpg" },
    "img/places/gainesville-devils-millhopper.jpg": { credit: "Ken Watford", license: "Public domain", link: "https://commons.wikimedia.org/wiki/File:Devil%27s_Millhopper_-_2.jpg" },
    "img/places/gainesville-paynes-prairie.jpg": { credit: "Ebyabe", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Micanopy_Paynes_Prairie_obs_twr_view01.jpg" },
    "img/places/naples-botanical-garden.jpg": { credit: "scott.zona", license: "CC BY 2.0", link: "https://commons.wikimedia.org/wiki/File:Naples_Botanic_Garden_03.jpg" },
    "img/places/naples-fifth-avenue.jpg": { credit: "PtKirk1295", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Naples,_Florida_St_Patrick%27s_Day_Parade.jpg" },
    "img/places/panama-city-downtown.jpg": { credit: "Stephen Hansley", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Sunset_over_the_port_of_Panama_City.jpg" },
    "img/places/panama-city-shell-island.jpg": { credit: "Nonrev.me", license: "CC BY 4.0", link: "https://commons.wikimedia.org/wiki/File:Island_Time_Sailing_Catamaran_on_Shell_Island.jpg" },
    "img/places/panama-city-st-andrews-park.jpg": { credit: "Ebyabe", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:PC_St_Andrews_SP_entr01.jpg" },
    "img/places/pensacola-beach.jpg": { credit: "APK", license: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Pensacola_Beach_in_Florida.jpg" },
    "img/places/pensacola-lighthouse.jpg": { credit: "tonya cook", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Pensacola_lighthouse_lens.JPG" },
    "img/places/pensacola-naval-aviation-museum.jpg": { credit: "Ebyabe", license: "CC BY-SA 3.0", link: "https://commons.wikimedia.org/wiki/File:Pensacola_FL_Naval_Aviation_msm01.jpg" }
  };

  /* ---------- the top 10 this week ----------
     The TOP_PINS_COUNT pins posted in the last TOP_PINS_DAYS days with the most likes, ranked
     1 to 10. A pin that gets a lot of likes climbs the list (and onto it). */
  const TOP_PINS_COUNT = 10;
  const TOP_PINS_DAYS = 7;

  // the city's pins, each with when it was posted and its likes (yours counted)
  function cityPins(city) {
    const openedAt = Date.now();
    const liked = new Set(readSaved(city.name, 'likedPins', []));
    return (SAMPLE_PINS[city.name] || []).map(pin => ({
      ...pin,
      postedAt: openedAt - pin.minutesAgo * 60 * 1000,
      likes: pin.likes + (liked.has(pin.id) ? 1 : 0),
      youLikedIt: liked.has(pin.id)
    }));
  }

  // this week's pins with the most likes, ranked
  function topPinsThisWeek(city) {
    const oldest = Date.now() - TOP_PINS_DAYS * 24 * 60 * 60 * 1000;
    return cityPins(city)
      .filter(pin => pin.postedAt >= oldest)
      .sort((first, second) => second.likes - first.likes)
      .slice(0, TOP_PINS_COUNT);
  }

  /* ---------- top restaurants, voted by locals ----------
     sampleVotes: FOR NOW, made-up vote counts so the list has a shape. */
  const RESTAURANTS = {
    Norfolk: [
      { id: 'doumars', name: 'Doumar’s Cones & BBQ', kind: 'Classic drive-in', sampleVotes: 412 },
      { id: 'freemason-abbey', name: 'Freemason Abbey', kind: 'American, in an old church', sampleVotes: 356 },
      { id: 'saltine', name: 'Saltine', kind: 'Seafood & oyster bar', sampleVotes: 298 },
      { id: 'grilled-cheese-bistro', name: 'The Grilled Cheese Bistro', kind: 'Comfort food', sampleVotes: 274 },
      { id: 'luce', name: 'Luce', kind: 'Italian', sampleVotes: 241 },
      { id: 'handsome-biscuit', name: 'Handsome Biscuit', kind: 'Breakfast & biscuits', sampleVotes: 203 }
    ],
    Richmond: [
      { id: 'mama-js', name: 'Mama J’s Kitchen', kind: 'Soul food', sampleVotes: 388 },
      { id: 'zzq', name: 'ZZQ Texas Craft Barbeque', kind: 'Barbecue', sampleVotes: 342 },
      { id: 'can-can', name: 'Can Can Brasserie', kind: 'French bistro', sampleVotes: 287 },
      { id: 'perlys', name: 'Perly’s', kind: 'Deli & brunch', sampleVotes: 251 },
      { id: 'lopossum', name: 'L’Opossum', kind: 'Creative American', sampleVotes: 219 },
      { id: 'sub-rosa', name: 'Sub Rosa Bakery', kind: 'Wood-fired bakery', sampleVotes: 196 }
    ],
    Miami: [
      { id: 'versailles', name: 'Versailles', kind: 'Cuban', sampleVotes: 451 },
      { id: 'joes-stone-crab', name: 'Joe’s Stone Crab', kind: 'Seafood', sampleVotes: 397 },
      { id: 'sanguich', name: 'Sanguich de Miami', kind: 'Cuban sandwiches', sampleVotes: 333 },
      { id: 'mandolin', name: 'Mandolin Aegean Bistro', kind: 'Greek & Turkish', sampleVotes: 284 },
      { id: 'zak-the-baker', name: 'Zak the Baker', kind: 'Bakery & café', sampleVotes: 238 },
      { id: 'azucar', name: 'Azucar Ice Cream Company', kind: 'Ice cream', sampleVotes: 207 }
    ],
    Orlando: [
      { id: 'hawkers', name: 'Hawkers Asian Street Food', kind: 'Asian street food', sampleVotes: 366 },
      { id: 'se7en-bites', name: 'Se7en Bites', kind: 'Bakery & brunch', sampleVotes: 321 },
      { id: 'ravenous-pig', name: 'The Ravenous Pig', kind: 'Gastropub', sampleVotes: 279 },
      { id: 'kabooki', name: 'Kabooki Sushi', kind: 'Sushi', sampleVotes: 246 },
      { id: 'black-bean-deli', name: 'Black Bean Deli', kind: 'Cuban', sampleVotes: 214 },
      { id: 'domu', name: 'DOMU', kind: 'Ramen', sampleVotes: 188 }
    ],
    Tampa: [
      { id: 'columbia', name: 'Columbia Restaurant', kind: 'Spanish & Cuban, since 1905', sampleVotes: 437 },
      { id: 'berns', name: 'Bern’s Steak House', kind: 'Steakhouse', sampleVotes: 402 },
      { id: 'la-segunda', name: 'La Segunda Bakery', kind: 'Cuban bakery', sampleVotes: 356 },
      { id: 'ulele', name: 'Ulele', kind: 'Florida native cooking', sampleVotes: 298 },
      { id: 'datz', name: 'Datz', kind: 'Comfort food', sampleVotes: 241 },
      { id: 'oxford-exchange', name: 'Oxford Exchange', kind: 'Brunch & café', sampleVotes: 219 }
    ],
    Jacksonville: [
      { id: 'metro-diner', name: 'Metro Diner', kind: 'Diner', sampleVotes: 341 },
      { id: 'clarks-fish-camp', name: 'Clark’s Fish Camp', kind: 'Seafood', sampleVotes: 309 },
      { id: 'biscottis', name: 'Biscottis', kind: 'American bistro', sampleVotes: 262 },
      { id: 'taverna', name: 'Taverna', kind: 'Italian', sampleVotes: 233 },
      { id: 'beach-road-chicken', name: 'Beach Road Chicken Dinners', kind: 'Fried chicken', sampleVotes: 214 },
      { id: 'southern-grounds', name: 'Southern Grounds', kind: 'Coffee & breakfast', sampleVotes: 181 }
    ],
    'Florida Keys': [
      { id: 'blue-heaven', name: 'Blue Heaven', kind: 'Caribbean, Key West', sampleVotes: 402 },
      { id: 'kermits', name: 'Kermit’s Key Lime Shoppe', kind: 'Key lime pie', sampleVotes: 365 },
      { id: 'hogfish', name: 'Hogfish Bar & Grill', kind: 'Seafood, Stock Island', sampleVotes: 318 },
      { id: 'keys-fisheries', name: 'Keys Fisheries', kind: 'Seafood, Marathon', sampleVotes: 276 },
      { id: 'lazy-days', name: 'Lazy Days', kind: 'Seafood, Islamorada', sampleVotes: 244 },
      { id: 'mangrove-mikes', name: 'Mangrove Mike’s', kind: 'Breakfast, Islamorada', sampleVotes: 201 }
    ],
    "Virginia Beach": [
      { id: "vb-r1", name: "Frank & Patty's", kind: "American", sampleVotes: 385 },
      { id: "vb-r2", name: "El Mexsal", kind: "Mexican", sampleVotes: 348 },
      { id: "vb-r3", name: "Driftwood Kitchen", kind: "American", sampleVotes: 305 },
      { id: "vb-r4", name: "Rick's Cafe", kind: "American", sampleVotes: 265 },
      { id: "vb-r5", name: "Tequila Jalisco Mexican Grill", kind: "Mexican", sampleVotes: 226 },
      { id: "vb-r6", name: "Domoishi", kind: "Japanese", sampleVotes: 177 }
    ],
    "Chesapeake": [
      { id: "chs-r1", name: "Ray's Pizza", kind: "Pizza", sampleVotes: 393 },
      { id: "chs-r2", name: "Mikado Japanese & Thai Restaurant", kind: "Asian", sampleVotes: 340 },
      { id: "chs-r3", name: "The Twisted Crab", kind: "Seafood", sampleVotes: 310 },
      { id: "chs-r4", name: "Maymar Filipino Restaurant", kind: "Filipino", sampleVotes: 247 },
      { id: "chs-r5", name: "Y Not Italian", kind: "Italian", sampleVotes: 207 },
      { id: "chs-r6", name: "619 Cantina", kind: "Mexican", sampleVotes: 176 }
    ],
    "Arlington": [
      { id: "arl-r1", name: "Capital Doner", kind: "Turkish", sampleVotes: 402 },
      { id: "arl-r2", name: "Padaek", kind: "Lao", sampleVotes: 345 },
      { id: "arl-r3", name: "Colony Grill", kind: "Pizza", sampleVotes: 312 },
      { id: "arl-r4", name: "Los Tios Grill", kind: "Mexican", sampleVotes: 246 },
      { id: "arl-r5", name: "Mele Bistro", kind: "Italian", sampleVotes: 205 },
      { id: "arl-r6", name: "Bep Viet Vietnamese Cuisine", kind: "Asian", sampleVotes: 179 }
    ],
    "Newport News": [
      { id: "nn-r1", name: "Farmer’s Table", kind: "Burger", sampleVotes: 380 },
      { id: "nn-r2", name: "Thai Erawan", kind: "Thai", sampleVotes: 335 },
      { id: "nn-r3", name: "Royal Deli & juice Bar", kind: "Deli", sampleVotes: 301 },
      { id: "nn-r4", name: "Juan's Mexican Cafe & Cantina", kind: "Mexican", sampleVotes: 248 },
      { id: "nn-r5", name: "Juicy King Crab House", kind: "Seafood", sampleVotes: 217 },
      { id: "nn-r6", name: "Bull Island Bistro", kind: "Seafood", sampleVotes: 160 }
    ],
    "Alexandria": [
      { id: "alx-r1", name: "Abi Azteca Grill", kind: "Mexican", sampleVotes: 382 },
      { id: "alx-r2", name: "Founding Farmers", kind: "American", sampleVotes: 348 },
      { id: "alx-r3", name: "El Tipico", kind: "Tex-mex", sampleVotes: 296 },
      { id: "alx-r4", name: "Jula's on the Potomac", kind: "American", sampleVotes: 265 },
      { id: "alx-r5", name: "Northside 10", kind: "American", sampleVotes: 208 },
      { id: "alx-r6", name: "Juliano's Subs & Pizza", kind: "Pizza", sampleVotes: 166 }
    ],
    "Hampton": [
      { id: "hpt-r1", name: "Anna's Italian Restaurant", kind: "Italian", sampleVotes: 389 },
      { id: "hpt-r2", name: "Mango Mangeaux", kind: "French", sampleVotes: 349 },
      { id: "hpt-r3", name: "Pier 88 Boiling Seafood & Bar", kind: "Seafood", sampleVotes: 303 },
      { id: "hpt-r4", name: "Hibachi", kind: "Japanese", sampleVotes: 260 },
      { id: "hpt-r5", name: "Surf Rider Restaurant", kind: "Seafood", sampleVotes: 207 },
      { id: "hpt-r6", name: "29th & Green Bistro", kind: "American", sampleVotes: 173 }
    ],
    "Roanoke": [
      { id: "roa-r1", name: "Wasabi Restaurant", kind: "Sushi", sampleVotes: 380 },
      { id: "roa-r2", name: "Bethlehem Restaurant & Grocery", kind: "Mediterranean", sampleVotes: 351 },
      { id: "roa-r3", name: "Cuban Island Restaurant", kind: "Cuban", sampleVotes: 311 },
      { id: "roa-r4", name: "Alexander's", kind: "American", sampleVotes: 246 },
      { id: "roa-r5", name: "Pueblo Chico", kind: "Mexican", sampleVotes: 206 },
      { id: "roa-r6", name: "Macado's", kind: "American", sampleVotes: 171 }
    ],
    "Portsmouth": [
      { id: "pts-r1", name: "Jackie Chen", kind: "Chinese", sampleVotes: 404 },
      { id: "pts-r2", name: "Punjabi Rasoi", kind: "Indian", sampleVotes: 338 },
      { id: "pts-r3", name: "MP Island Cafe", kind: "Caribbean", sampleVotes: 310 },
      { id: "pts-r4", name: "Cock Island Bar and Grille", kind: "Bar and grill", sampleVotes: 262 },
      { id: "pts-r5", name: "Taqueria La Hacienda", kind: "Mexican", sampleVotes: 216 },
      { id: "pts-r6", name: "Jem's Take a Plate", kind: "Southern", sampleVotes: 185 }
    ],
    "Suffolk": [
      { id: "sfk-r1", name: "Jamminz", kind: "Jamaican", sampleVotes: 409 },
      { id: "sfk-r2", name: "Iron Chef", kind: "Japanese", sampleVotes: 361 },
      { id: "sfk-r3", name: "El Korita Restaurante Mexicano", kind: "Mexican", sampleVotes: 292 },
      { id: "sfk-r4", name: "Harper's Table", kind: "American", sampleVotes: 250 },
      { id: "sfk-r5", name: "Cazzadores", kind: "Mexican", sampleVotes: 221 },
      { id: "sfk-r6", name: "Danny's Downtown Dogs", kind: "American", sampleVotes: 184 }
    ],
    "Lynchburg": [
      { id: "lyn-r1", name: "Tori Blue", kind: "American", sampleVotes: 397 },
      { id: "lyn-r2", name: "Charley's", kind: "American", sampleVotes: 335 },
      { id: "lyn-r3", name: "Hueso Loco", kind: "Mexican", sampleVotes: 292 },
      { id: "lyn-r4", name: "{RA} Bistro", kind: "American", sampleVotes: 246 },
      { id: "lyn-r5", name: "Mizumi Japanese Bistro", kind: "Japanese", sampleVotes: 211 },
      { id: "lyn-r6", name: "Uno Mas", kind: "Mexican", sampleVotes: 179 }
    ],
    "Fort Lauderdale": [
      { id: "ftl-r1", name: "Rustic Inn Crabhouse", kind: "Seafood", sampleVotes: 397 },
      { id: "ftl-r2", name: "Sakura Ramen", kind: "Asian", sampleVotes: 357 },
      { id: "ftl-r3", name: "New Hong Kong Restaurant", kind: "Chinese", sampleVotes: 319 },
      { id: "ftl-r4", name: "Padrino's Cuban Restaurant", kind: "Cuban", sampleVotes: 251 },
      { id: "ftl-r5", name: "The Floridan Diner", kind: "American", sampleVotes: 221 },
      { id: "ftl-r6", name: "Heart Rock Sushi", kind: "Sushi", sampleVotes: 184 }
    ],
    "St. Petersburg": [
      { id: "stp-r1", name: "Elliott Aster", kind: "New american", sampleVotes: 394 },
      { id: "stp-r2", name: "Allelo", kind: "Mediterranean", sampleVotes: 351 },
      { id: "stp-r3", name: "The Avenue", kind: "Burger", sampleVotes: 313 },
      { id: "stp-r4", name: "Fitlife Foods", kind: "Healthy", sampleVotes: 258 },
      { id: "stp-r5", name: "The Moon Under Water", kind: "Indian", sampleVotes: 202 },
      { id: "stp-r6", name: "The Library", kind: "American", sampleVotes: 171 }
    ],
    "Tallahassee": [
      { id: "tlh-r1", name: "Blossom Kitchen", kind: "Asian", sampleVotes: 384 },
      { id: "tlh-r2", name: "Cafe Molido", kind: "Cuban", sampleVotes: 361 },
      { id: "tlh-r3", name: "Lemongrass", kind: "Indian", sampleVotes: 301 },
      { id: "tlh-r4", name: "Arepana", kind: "Latin american", sampleVotes: 268 },
      { id: "tlh-r5", name: "Habana's Boardwalk", kind: "Cuban", sampleVotes: 215 },
      { id: "tlh-r6", name: "Kairos", kind: "Greek", sampleVotes: 156 }
    ],
    "Panama City": [
      { id: "pcy-r2", name: "Los Rancheros Mexican Restaurant", kind: "Mexican", sampleVotes: 353 },
      { id: "pcy-r3", name: "Pana Roma Pizza and Pasta", kind: "Pizza", sampleVotes: 314 },
      { id: "pcy-r4", name: "Fin's Japanese Restaurant", kind: "Japanese", sampleVotes: 256 },
      { id: "pcy-r5", name: "Los Antojitos Mexican Restaurant", kind: "Mexican", sampleVotes: 209 },
      { id: "pcy-r6", name: "Cahall's Deli", kind: "Sandwich", sampleVotes: 160 }
    ],
    "Gainesville": [
      { id: "gnv-r1", name: "Reggae Shack Cafe", kind: "Jamaican", sampleVotes: 410 },
      { id: "gnv-r2", name: "Piesanos", kind: "Pizza", sampleVotes: 359 },
      { id: "gnv-r3", name: "Las Carretas Mexican Restaurant", kind: "Mexican", sampleVotes: 298 },
      { id: "gnv-r4", name: "Pleasant Street Pizza", kind: "Pizza", sampleVotes: 249 },
      { id: "gnv-r5", name: "Mini Momo", kind: "Asian", sampleVotes: 224 },
      { id: "gnv-r6", name: "Momoyaki", kind: "Korean", sampleVotes: 178 }
    ],
    "Pensacola": [
      { id: "pns-r1", name: "Dog House Deli", kind: "Hot dog", sampleVotes: 388 },
      { id: "pns-r2", name: "Sabai on Jefferson", kind: "Thai", sampleVotes: 354 },
      { id: "pns-r3", name: "Cactus Cantina Mexican Grill", kind: "Mexican", sampleVotes: 315 },
      { id: "pns-r4", name: "Happy China Restaurant", kind: "Chinese", sampleVotes: 263 },
      { id: "pns-r5", name: "BAPU'S FOOD STOP", kind: "Mediterranean", sampleVotes: 227 },
      { id: "pns-r6", name: "Hub Stacey's", kind: "American", sampleVotes: 177 }
    ],
    "Fort Myers": [
      { id: "fmy-r1", name: "Pinchers", kind: "Seafood", sampleVotes: 392 },
      { id: "fmy-r2", name: "Capone's Coal Fired Pizza", kind: "Pizza", sampleVotes: 349 },
      { id: "fmy-r3", name: "Firehouse Sports Grill", kind: "American", sampleVotes: 313 },
      { id: "fmy-r4", name: "Bennett's Fresh Roast", kind: "Coffee shop", sampleVotes: 262 },
      { id: "fmy-r5", name: "10 Twenty Five", kind: "Burger", sampleVotes: 226 },
      { id: "fmy-r6", name: "Reuben's Smokehouse", kind: "Barbecue", sampleVotes: 178 }
    ],
    "Naples": [
      { id: "nap-r1", name: "Lavender Cafe & Bistro", kind: "Mediterranean", sampleVotes: 405 },
      { id: "nap-r2", name: "Le Colonial", kind: "Vietnamese", sampleVotes: 343 },
      { id: "nap-r3", name: "Keewaydin's on Fifth", kind: "Caribbean", sampleVotes: 299 },
      { id: "nap-r4", name: "Grouper & Chips", kind: "Seafood", sampleVotes: 273 },
      { id: "nap-r5", name: "Fish Restaurant", kind: "Seafood", sampleVotes: 203 },
      { id: "nap-r6", name: "Bistro La Baguette", kind: "French", sampleVotes: 176 }
    ],
    "Destin": [
      { id: "dst-r1", name: "Bric à Brac", kind: "Seafood", sampleVotes: 390 },
      { id: "dst-r2", name: "El Jalisco", kind: "Mexican", sampleVotes: 340 },
      { id: "dst-r3", name: "Ciao Italian Bistro & Pizza", kind: "Italian", sampleVotes: 296 },
      { id: "dst-r4", name: "Fish On Seafood House", kind: "Seafood", sampleVotes: 270 }
    ]
  };

  const CLOSE_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const HEART_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  const REPLY_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  const FLAG_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h11l-1.5 4L16 12H5"/></svg>';
  // the check mark in front of "Local": this person lives in the city
  const CHECK_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const LOCAL_TAG = `<span class="cp-local-tag">${CHECK_ICON}Local</span>`;
  const LOCK_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  const GROW_MS = 460;
  const SHRINK_MS = 320;
  const GROW_EASING = 'cubic-bezier(.2, .85, .25, 1)';
  const SHRINK_EASING = 'cubic-bezier(.4, 0, .9, .4)';

  let pageCity = null;      // the city whose page is open (from city-news.js), or null
  let pagePinHead = null;   // the pin head it grew out of
  let backdrop = null;      // the dimmed map behind the page
  let page = null;          // the page itself
  let closing = null;       // the animation while it shrinks back into its pin
  let lastFocus = null;     // what had the keyboard focus before the page opened

  // the red dots: what's on screen now, and the timers that mark things as seen
  const SEEN_AFTER_MS = 1200;          // looking at a part this long counts as having seen it
  const NEWS_UPDATE_MINUTES = 5;       // while the page is open, the news is checked this often
  let showingPosts = [];               // the board's posts on the page now
  let showingHeadlines = [];           // the news stories on the page now
  const partsInView = new Set();       // 'news' / 'board' while they're on screen
  const seenTimers = {};               // part name → the timer that will mark it as seen
  let partWatcher = null;              // notices when a part scrolls into view (or its tab opens)
  let lateArrivalTimer = null;
  let newsUpdateTimer = null;

  /* ---------- who's looking: a local, a visitor, or nobody signed in ---------- */

  // the signed-in person from the app's saved data in this browser (see KEY in app.js), or null
  function signedInPerson() {
    try {
      const saved = JSON.parse(localStorage.getItem('pins.v1'));
      return saved && saved.me ? saved.me : null;
    } catch (problem) {
      return null;
    }
  }

  // true when a ZIP code is inside the city
  function zipIsInCity(zip, cityPage) {
    const zipNumber = Number(zip);
    if (!/^[0-9]{5}$/.test(String(zip || ''))) {
      return false;
    }
    for (const [lowest, highest] of cityPage.zipRanges) {
      if (zipNumber >= lowest && zipNumber <= highest) {
        return true;
      }
    }
    return false;
  }

  // 'local', 'visitor' (signed in, lives somewhere else) or 'signedOut'
  function whoIsLooking(cityPage) {
    const person = signedInPerson();
    if (!person) {
      return 'signedOut';
    }
    if (zipIsInCity(person.zip, cityPage)) {
      return 'local';
    }
    return 'visitor';
  }

  /* ---------- what's kept in this browser: your posts, likes, reports and votes ---------- */

  function storageKey(cityName, what) {
    return `pins.cityPage.${cityName.toLowerCase()}.${what}`;
  }

  function readSaved(cityName, what, empty) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey(cityName, what)));
      return saved === null ? empty : saved;
    } catch (problem) {
      return empty;
    }
  }

  function writeSaved(cityName, what, value) {
    try {
      localStorage.setItem(storageKey(cityName, what), JSON.stringify(value));
    } catch (problem) {
      // out of space: it just isn't remembered
    }
  }

  // this month, like "2026-12": a vote counts for one month
  function thisMonth() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${month}`;
  }

  function monthName() {
    return new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }

  /* ---------- making the page ---------- */

  function makePage() {
    backdrop = document.createElement('div');
    backdrop.className = 'city-page-backdrop';
    backdrop.hidden = true;
    backdrop.addEventListener('click', () => minimizeCityPage());
    document.body.appendChild(backdrop);

    page = document.createElement('section');
    page.className = 'city-page';
    page.hidden = true;
    page.setAttribute('role', 'dialog');
    page.setAttribute('aria-modal', 'true');
    document.body.appendChild(page);
    followSwipeToExit();
    followDragAcrossTabs();
    followPullToRefresh();
    // a tap on the see-through space (where you see the map), not on a card: back to the small window
    page.addEventListener('click', event => {
      const onTheMap = event.target === page || event.target.matches('.cp-columns, .cp-cover, .cp-tabs, .cp-membership');
      if (onTheMap) {
        minimizeCityPage();
      }
    });
    // while a city page is open, the map focuses on the city pins: the events, people's pins and
    // businesses step aside (style.css: .focus-city), and come back when it closes
    new MutationObserver(() => {
      const open = !page.hidden;
      document.documentElement.classList.toggle('focus-city', open);
      // (closing brings it back sooner, as the page starts to shrink; this is just in case)
      sideBarAway(open);
      const pinsMap = document.getElementById('map').pinsMap;
      const lookingAtOnePerson = document.documentElement.classList.contains('one-person-map');
      if (pinsMap && pinsMap.setBusinessesVisible) {
        pinsMap.setBusinessesVisible(!open && !lookingAtOnePerson);
      }
    }).observe(page, { attributes: true, attributeFilter: ['hidden'] });

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') {
        return;
      }
      if (reelPlayer && !reelPlayer.hidden) {
        closeReelPlayer();
        return;
      }
      if (threadWindow) {
        closeThread(false);
        return;
      }
      if (page && !page.hidden) {
        closeCityPage();
      }
    });
  }

  /* A hard swipe from left to right closes the city page. The page follows your finger while it's
     clearly a sideways swipe, then either slides away (far enough or fast enough) or springs back.
     Rows that scroll sideways are left alone unless they're already scrolled all the way left. */
  const SWIPE_EXIT_DISTANCE = 70;    // pixels sideways that close the page
  const SWIPE_EXIT_SPEED = 0.45;     // or a quick flick: pixels per millisecond
  const SWIPE_EXIT_MS = 260;

  // true if something under the finger can still scroll left (then the swipe belongs to it)
  function rowCanScrollLeft(element) {
    for (let node = element; node && node !== page; node = node.parentElement) {
      const scrollsSideways = node.scrollWidth > node.clientWidth + 2 && getComputedStyle(node).overflowX !== 'visible';
      if (scrollsSideways && node.scrollLeft > 2) {
        return true;
      }
    }
    return false;
  }

  /* Swiping sideways on the city page:
     - Over News / Top Restaurants / Town Square: the part follows your finger, and letting go
       goes to the next part (finger to the left) or the one before (to the right).
     - A big swipe there (past DRAMATIC_SHARE of the screen) turns into swiping the whole page away.
     - Anywhere else on the page: the whole page follows your finger and swipes away. */
  const PART_SWIPE_PIXELS = 50;   // how far sideways a swipe goes to change the part
  const DRAMATIC_SHARE = 0.4;     // a swipe over the parts this far across takes the whole page away

  /* ---------- pull down to refresh the city page (the same pin as on profiles) ----------
     At the top of the page, pulling down slides the page down. In the gap above it a pin rises,
     lights up once it's far enough, and floats higher the farther you pull. Let go and it drops
     (a quick fall, a squash, a puff of dust) while the page gets fresh news, posts, restaurants and
     top pins; then the page springs back up. */
  const CITY_PULL_RESISTANCE = 0.5;  // the page moves half as far as your finger
  const CITY_PULL_TO_REFRESH = 80;   // pixels (after resistance) that count as far enough
  const CITY_PULL_FARTHEST = 140;
  const CITY_PULL_HOLD_AT = 64;      // where the page waits while the pin lands
  const CITY_PIN_HIDDEN_BELOW = 44;  // the pin starts tucked under the page's top edge
  const CITY_LIFT_STARTS_AT = 70;    // pulled past this, the pin lifts into the air
  const CITY_LIFT_PER_PIXEL = 0.8;
  const CITY_PIN_FALL_MS = 230;
  const CITY_PIN_SQUASH_MS = 170;
  const CITY_SHORTEST_FALL = 22;
  const CITY_SPRING_BACK_MS = 380;

  function followPullToRefresh() {
    const pin = document.createElement('div');
    pin.className = 'pull-pin city-pull-pin';
    pin.setAttribute('aria-hidden', 'true');
    pin.innerHTML = `<span class="pull-pin-shadow"></span>
      <svg class="pull-pin-icon" viewBox="0 0 24 40"><line x1="12" y1="16" x2="12" y2="38" stroke="#e8e8ea" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="12" cy="11" r="9" fill="#ff3347"/><circle cx="9" cy="8" r="2.6" fill="#fff" opacity=".55"/></svg>`;
    document.body.appendChild(pin);
    const pinIcon = pin.querySelector('.pull-pin-icon');
    const pinShadow = pin.querySelector('.pull-pin-shadow');
    let pull = null;      // { startX, startY, down, following }
    let refreshing = false;

    function pinHeightFor(down) {
      const risen = Math.min(1, down / CITY_PULL_TO_REFRESH);
      const tucked = (1 - risen) * CITY_PIN_HIDDEN_BELOW;
      const lifted = Math.max(0, down - CITY_LIFT_STARTS_AT) * CITY_LIFT_PER_PIXEL;
      return lifted - tucked;
    }

    function placePin(height) {
      pinIcon.style.transform = `translateY(${-height}px)`;
      const floating = Math.max(0, height);
      const shadowSize = Math.max(0.35, 1 - floating / 70);
      pinShadow.style.transform = `scale(${shadowSize})`;
      pinShadow.style.opacity = String(0.8 * shadowSize);
    }

    function showPull(down) {
      page.style.transform = down > 0 ? `translateY(${down}px)` : '';
      pin.style.transform = `translateY(${down}px)`;
      placePin(pinHeightFor(down));
      pin.style.opacity = String(Math.min(1, down / (CITY_PULL_TO_REFRESH * 0.6)));
      pin.classList.toggle('ready', down >= CITY_PULL_TO_REFRESH);
    }

    function springBack() {
      page.classList.add('pull-returning');
      pin.classList.add('pull-returning', 'leaving');
      showPull(0);
      setTimeout(() => {
        page.classList.remove('pull-returning');
        pin.classList.remove('ready', 'leaving', 'pull-returning');
        page.style.transform = '';
      }, CITY_SPRING_BACK_MS);
    }

    function dropPin(fromHeight) {
      placePin(0);
      if (!pinIcon.animate) return Promise.resolve();
      const fall = pinIcon.animate([
        { transform: `translateY(${-fromHeight}px)` },
        { transform: 'translateY(0)' }
      ], { duration: CITY_PIN_FALL_MS, easing: 'cubic-bezier(.55, 0, 1, .45)' });
      return fall.finished.then(() => {
        kickUpDust();
        if (navigator.vibrate) navigator.vibrate(8);
        const squash = pinIcon.animate([
          { transform: 'translateY(0) scale(1.14, .8)' },
          { transform: 'translateY(-4px) scale(.96, 1.05)', offset: 0.55 },
          { transform: 'translateY(0) scale(1)' }
        ], { duration: CITY_PIN_SQUASH_MS, easing: 'ease-out' });
        return squash.finished;
      }).catch(() => {});
    }

    function kickUpDust() {
      const DUST_COUNT = 7;
      for (let index = 0; index < DUST_COUNT; index++) {
        const speck = document.createElement('span');
        speck.className = 'pull-dust';
        const angle = (index / (DUST_COUNT - 1)) * Math.PI;
        speck.style.setProperty('--fly-x', `${Math.cos(angle) * 26}px`);
        speck.style.setProperty('--fly-y', `${-Math.sin(angle) * 12 - 4}px`);
        pin.appendChild(speck);
        setTimeout(() => speck.remove(), 600);
      }
    }

    // everything on the page drawn again, fresh (the news is asked for again too)
    function refreshEverything() {
      if (!pageCity) return Promise.resolve();
      const city = pageCity;
      const viewer = whoIsLooking(CITY_PAGES[city.name]);
      drawPosts(city, viewer);
      drawRestaurants(city, viewer);
      drawTopPins(city, viewer);
      return drawNews(city);
    }

    async function refresh(pulledTo) {
      refreshing = true;
      const freshNews = refreshEverything().catch(() => {});
      page.classList.add('pull-returning');
      pin.classList.add('pull-returning');
      page.style.transform = `translateY(${CITY_PULL_HOLD_AT}px)`;
      pin.style.transform = `translateY(${CITY_PULL_HOLD_AT}px)`;
      await dropPin(Math.max(CITY_SHORTEST_FALL, pinHeightFor(pulledTo)));
      const LONGEST_WAIT_MS = 1500; // a slow connection: the page goes back up, and the news fills in when it's in
      await Promise.race([freshNews, new Promise(resolve => setTimeout(resolve, LONGEST_WAIT_MS))]);
      springBack();
      refreshing = false;
    }

    page.addEventListener('touchstart', event => {
      pull = null;
      const canPull = !page.hidden && !closing && !refreshing && page.scrollTop <= 0 && event.touches.length === 1;
      if (!canPull || event.target.closest('.cp-thread')) return;
      // the pin sits on the page's top edge, wherever the page is on the screen
      pin.style.top = `${page.getBoundingClientRect().top - pin.offsetHeight}px`;
      const touch = event.touches[0];
      pull = { startX: touch.clientX, startY: touch.clientY, down: 0, following: false };
    }, { passive: true });

    page.addEventListener('touchmove', event => {
      if (!pull) return;
      const touch = event.touches[0];
      const movedDown = touch.clientY - pull.startY;
      const movedSideways = Math.abs(touch.clientX - pull.startX);
      if (!pull.following) {
        if (movedDown < 0 || movedSideways > 12) {
          pull = null; // scrolling down the page, or the sideways swipe
          return;
        }
        const clearlyDown = movedDown > 8 && movedDown > movedSideways * 1.5;
        if (!clearlyDown) return;
        pull.following = true;
        pin.classList.remove('leaving');
      }
      event.preventDefault();
      pull.down = Math.min(CITY_PULL_FARTHEST, movedDown * CITY_PULL_RESISTANCE);
      showPull(pull.down);
    }, { passive: false });

    page.addEventListener('touchend', () => {
      if (!pull || !pull.following) {
        pull = null;
        return;
      }
      const pulledTo = pull.down;
      pull = null;
      if (pulledTo >= CITY_PULL_TO_REFRESH) {
        refresh(pulledTo);
      } else {
        springBack();
      }
    }, { passive: true });
  }

  function followSwipeToExit() {
    let swipe = null;
    page.addEventListener('touchstart', event => {
      swipe = null;
      const busy = closing || event.touches.length !== 1 || event.target.closest('.cp-thread, .cp-tabs');
      // a row that scrolls sideways by itself (like the top pins) keeps its swipes
      if (busy || onASidewaysRow(event.target)) {
        return;
      }
      const touch = event.touches[0];
      const overTheParts = phoneTabsShowing() && Boolean(event.target.closest('.cp-columns'));
      swipe = {
        x: touch.clientX,
        y: touch.clientY,
        time: performance.now(),
        following: false,
        moved: 0,
        mode: overTheParts ? 'part' : 'page', // what follows the finger
      };
    }, { passive: true });

    // the part showing right now (News, Top Restaurants or Town Square)
    function shownPart() {
      return page.querySelector('.cp-part[data-part="' + partShowing() + '"]');
    }

    // the page follows the finger, shrinking a touch like a card being picked up
    // (drawn once per screen frame, so it never stutters)
    let pageFrame = null;
    function movePage(across) {
      if (pageFrame) {
        cancelAnimationFrame(pageFrame);
      }
      pageFrame = requestAnimationFrame(() => {
        pageFrame = null;
        const share = Math.min(1, Math.abs(across) / innerWidth);
        page.style.willChange = 'transform, opacity';
        page.style.transform = `translate3d(${across}px, 0, 0) scale(${(1 - share * 0.1).toFixed(4)})`;
        page.style.opacity = String(1 - share * 0.35);
        backdrop.style.opacity = String(Math.max(0.2, 1 - share));
      });
    }

    page.addEventListener('touchmove', event => {
      if (!swipe) {
        return;
      }
      const touch = event.touches[0];
      const across = touch.clientX - swipe.x;
      const upOrDown = Math.abs(touch.clientY - swipe.y);
      if (!swipe.following) {
        const clearlyScrolling = upOrDown > 14 && upOrDown > Math.abs(across);
        if (clearlyScrolling) {
          swipe = null;
          return;
        }
        const clearlySideways = Math.abs(across) > 10 && Math.abs(across) > upOrDown * 1.2;
        if (!clearlySideways) {
          return;
        }
        swipe.following = true;
        swipe.x = touch.clientX; // follow from here, so nothing jumps
        page.classList.add('swiping-away');
      }
      swipe.moved = touch.clientX - swipe.x;
      // a big swipe over the parts: from here on it's the whole page that goes
      if (swipe.mode === 'part' && Math.abs(swipe.moved) > innerWidth * DRAMATIC_SHARE) {
        swipe.mode = 'page';
        const part = shownPart();
        if (part) {
          part.style.transform = '';
          part.style.opacity = '';
        }
      }
      if (swipe.mode === 'part') {
        const part = shownPart();
        if (part) {
          part.style.transform = `translateX(${swipe.moved}px)`;
          part.style.opacity = String(1 - Math.min(0.6, Math.abs(swipe.moved) / innerWidth));
        }
        return;
      }
      movePage(swipe.moved);
    }, { passive: true });

    function letGo() {
      if (!swipe || !swipe.following) {
        swipe = null;
        return;
      }
      const moved = swipe.moved;
      const mode = swipe.mode;
      const speed = Math.abs(moved) / Math.max(1, performance.now() - swipe.time);
      swipe = null;
      page.classList.remove('swiping-away');

      if (mode === 'part') {
        const part = shownPart();
        const step = moved < 0 ? 1 : -1;
        const newPlace = PART_ORDER.indexOf(partShowing()) + step;
        const changePart = Math.abs(moved) > PART_SWIPE_PIXELS && newPlace >= 0 && newPlace < PART_ORDER.length;
        if (part) {
          const from = part.style.transform || 'none';
          const fromOpacity = part.style.opacity || '1';
          part.style.transform = '';
          part.style.opacity = '';
          if (!changePart) {
            // not far enough (or no part that way): spring back
            part.animate([{ transform: from, opacity: fromOpacity }, { transform: 'none', opacity: 1 }],
              { duration: 220, easing: 'cubic-bezier(.2, .8, .2, 1)' });
          }
        }
        if (changePart) {
          showPart(PART_ORDER[newPlace], step);
        }
        return;
      }

      // a frame still waiting would move the page after you let go: drop it
      if (pageFrame) {
        cancelAnimationFrame(pageFrame);
        pageFrame = null;
      }
      page.style.willChange = '';
      const startOpacity = page.style.opacity || '1';
      if (Math.abs(moved) > SWIPE_EXIT_DISTANCE || speed > SWIPE_EXIT_SPEED) {
        slideAway(moved); // it carries on from the page's place and fade right now
        return;
      }
      // not hard enough: it settles back, from exactly where the finger left it
      const startTransform = page.style.transform || `translate3d(${moved}px, 0, 0) scale(1)`;
      page.style.opacity = '';
      page.animate(
        [{ transform: startTransform, opacity: startOpacity }, { transform: 'translate3d(0px, 0, 0) scale(1)', opacity: 1 }],
        { duration: 320, easing: 'cubic-bezier(.2, .9, .25, 1)' }
      );
      page.style.transform = '';
      backdrop.style.opacity = '';
    }
    page.addEventListener('touchend', letGo);
    page.addEventListener('touchcancel', letGo);
  }

  // the page carries on off the side it was swiped toward, then closes
  function slideAway(fromX) {
    closeThread(true);
    // opened from the side bar's City button: the swipe tucks it back into the button,
    // just like tapping the button again does
    if (pageButton) {
      backdrop.style.opacity = '';
      tuckIntoButton(fromX);
      return;
    }
    sideBarAway(false);
    mapSharpAgain(); // the map comes back sharp right away, not after the page has finished leaving
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.releaseSpin('city page');
    }
    stopPageTimers();
    closeReelPlayer(true);
    // it carries on from exactly where the finger left it, and glides off, slowing as it goes
    const fromTransform = page.style.transform || `translate3d(${fromX}px, 0, 0) scale(1)`;
    const fromOpacity = Number(page.style.opacity || 1);
    page.style.transform = '';
    page.style.opacity = '';
    closing = page.animate(
      [
        { transform: fromTransform, opacity: fromOpacity },
        { transform: `translate3d(${fromX < 0 ? -innerWidth : innerWidth}px, 0, 0) scale(.9)`, opacity: 0 }
      ],
      { duration: SWIPE_EXIT_MS, easing: 'cubic-bezier(.25, .8, .25, 1)' }
    );
    const backdropFrom = Number(backdrop.style.opacity || 1);
    backdrop.style.opacity = '';
    backdrop.animate([{ opacity: backdropFrom }, { opacity: 0 }], { duration: SWIPE_EXIT_MS });
    closing.onfinish = () => {
      closing = null;
      page.hidden = true;
      backdrop.hidden = true;
      pageCity = null;
      if (lastFocus && lastFocus.focus) {
        lastFocus.focus({ preventScroll: true });
      }
    };
  }

  // the shrink icon, the same one a widened profile has
  const SHRINK_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';

  // turning the phone or resizing the window: the page keeps filling its spot
  addEventListener('resize', () => {
    if (page && !page.hidden && !closing) {
      setPageBox(pageBox());
    }
  });

  // the maximize icon (arrows pointing out to the corners) and the "back to the window" icon
  const MAXIMIZE_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
  const UNMAXIMIZE_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10h-6V4M4 14h6v6M14 10l7-7M10 14l-7 7"/></svg>';

  // true while the page fills the whole screen (over the side bar too)
  let pageMaximized = false;

  // the whole screen
  function fullScreenBox() {
    return { left: 0, top: 0, width: innerWidth, height: innerHeight };
  }

  // where the page sits right now: the whole screen, or the usual window
  function pageBox() {
    return pageMaximized ? fullScreenBox() : bigPageBox();
  }

  // put the page at a box on the screen
  function setPageBox(box) {
    page.style.left = box.left + 'px';
    page.style.top = box.top + 'px';
    page.style.width = box.width + 'px';
    page.style.height = box.height + 'px';
    page.classList.toggle('maximized', pageMaximized);
  }

  // the maximize button: grows the page to fill the whole screen, or back down to the window
  const RESIZE_MS = 360;
  function toggleMaximize() {
    if (!page || page.hidden || closing) {
      return;
    }
    const before = page.getBoundingClientRect();
    pageMaximized = !pageMaximized;
    const after = pageBox();
    setPageBox(after);
    updateMaximizeButton();
    page.style.transformOrigin = '0 0';
    page.animate(
      [{ transform: shrunkOnto(after, before) }, { transform: 'none' }],
      { duration: RESIZE_MS, easing: GROW_EASING }
    );
  }

  function updateMaximizeButton() {
    const button = page && page.querySelector('.cp-maximize');
    if (!button) {
      return;
    }
    button.innerHTML = pageMaximized ? UNMAXIMIZE_ICON : MAXIMIZE_ICON;
    button.setAttribute('aria-label', pageMaximized ? 'Back to a window' : 'Full screen');
  }

  /* Where the big page sits: the same spot as a widened profile.
     On a phone: the whole screen but a strip on the right for the side bar.
     On a computer: up to 1240 pixels wide, in the middle, leaving the side bar uncovered. */
  function bigPageBox() {
    const rootStyle = getComputedStyle(document.documentElement);
    const notch = parseFloat(rootStyle.getPropertyValue('--sat')) || 0;
    const homeBar = parseFloat(rootStyle.getPropertyValue('--sab')) || 0;
    // a column in the middle of the screen, like the events feed (the side bar steps away)
    const EDGE = 12;
    const WIDEST = 680;
    const TOP_GAP = 20; // a nudge down from the top, level with the temperature in the corner
    const width = Math.min(WIDEST, innerWidth - 2 * EDGE);
    return {
      left: (innerWidth - width) / 2,
      top: TOP_GAP + notch,
      width,
      height: innerHeight - TOP_GAP - EDGE - notch - homeBar
    };
  }

  // the transform that makes the page (at its big spot) look like it's sitting on a smaller box
  function shrunkOnto(bigBox, smallBox) {
    const moveX = smallBox.left - bigBox.left;
    const moveY = smallBox.top - bigBox.top;
    const scaleX = smallBox.width / bigBox.width;
    const scaleY = smallBox.height / bigBox.height;
    return `translate(${moveX}px, ${moveY}px) scale(${scaleX}, ${scaleY})`;
  }

  let pageButton = null;    // the side bar's City button, when the page was opened from it

  // The page grows out of the small window it was widened from (fromBox), out of the side bar's
  // City button (fromButton), or else out of its pin.
  function openCityPage(city, pinHead, fromBox, fromButton) {
    pageButton = fromButton || null;
    if (pageButton) {
      fromBox = pageButton.getBoundingClientRect();
      pageButton.classList.add('on');
    }
    const cityPage = CITY_PAGES[city.name];
    if (!cityPage) {
      return false;
    }
    if (!page) {
      makePage();
    }
    if (closing) {
      closing.cancel();
      closing = null;
    }
    pageCity = city;
    pagePinHead = pinHead;
    lastFocus = document.activeElement;

    // the globe holds still while the page is open
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.holdSpin('city page');
    }

    drawPage(city, cityPage);
    backdrop.hidden = false;
    page.hidden = false;
    page.scrollTop = 0;
    page.setAttribute('aria-label', `${cityPage.fullName}, ${city.state}`);

    // always the window in the middle, with the blurred map around it (like the events feed)
    pageMaximized = false;
    const box = pageBox();
    setPageBox(box);
    updateMaximizeButton();

    if (fromBox) {
      // grow out of the small window: it starts exactly on top of it
      page.style.transformOrigin = '0 0';
      page.animate(
        [
          { transform: shrunkOnto(box, fromBox), borderRadius: '22px' },
          { transform: 'none', borderRadius: '26px' }
        ],
        { duration: GROW_MS, easing: GROW_EASING }
      );
    } else {
      // grow from the pin's head
      page.style.transformOrigin = originAtThePin();
      page.animate(
        [
          { transform: 'scale(0.05)', opacity: 0, borderRadius: '50%' },
          { transform: 'scale(1)', opacity: 1, borderRadius: '26px' }
        ],
        { duration: GROW_MS, easing: GROW_EASING }
      );
    }
    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: GROW_MS });
    // keyboard focus moves into the page itself (not onto its back arrow, which made phones
    // draw a box around the arrow)
    page.setAttribute('tabindex', '-1');
    page.focus({ preventScroll: true });
    return true;
  }

  // the shrink button: back to the small window on the pin (or, with no pin to go back to, closed)
  // back to where it came from: the small window on the map (opened from a pin),
  // or into the City button (opened from the side bar)
  function minimizeCityPage() {
    if (pageButton) {
      closeCityPage();
      return;
    }
    shrinkToSmallWindow();
  }

  function shrinkToSmallWindow() {
    if (!page || page.hidden || closing) {
      return;
    }
    closeThread(true);
    sideBarAway(false);
    mapSharpAgain(); // the map comes back sharp right away, not after the page has finished leaving
    if (pageButton) {
      pageButton.classList.remove('on');
      pageButton = null;
    }
    const news = window.PinsCityNews;
    const smallBox = news ? news.backToSmallWindow(pageCity, pagePinHead) : null;
    if (!smallBox) {
      closeCityPage();
      return;
    }
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.releaseSpin('city page');
    }
    stopPageTimers();
    closeReelPlayer(true);
    const bigBox = page.getBoundingClientRect();
    page.style.transformOrigin = '0 0';
    closing = page.animate(
      [
        { transform: 'none', opacity: 1, borderRadius: '26px' },
        { transform: shrunkOnto(bigBox, smallBox), opacity: 0, borderRadius: '22px' }
      ],
      { duration: SHRINK_MS, easing: SHRINK_EASING }
    );
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK_MS });
    closing.onfinish = () => {
      closing = null;
      page.hidden = true;
      backdrop.hidden = true;
      pageCity = null;
    };
  }

  /* While a city page is open, the side bar (and the Pin in and location buttons) glide off to the
     right, like in the events feed (style.css: .city-page-open), and come back as it closes. */
  function sideBarAway(away) {
    document.documentElement.classList.toggle('city-page-open', away);
  }

  // the page is leaving: the map's blur clears at once (style.css: "the map comes back fast")
  function mapSharpAgain() {
    document.documentElement.classList.remove('focus-city');
  }

  // where a side bar button will be once the side bar is back (it's away while the page is open)
  function boxOnceTheSideBarIsBack(button) {
    const dock = button.closest('.dock');
    if (!dock) {
      return button.getBoundingClientRect();
    }
    dock.style.transition = 'none';       // jump it back for a moment, to measure...
    sideBarAway(false);
    const box = button.getBoundingClientRect();
    sideBarAway(true);                    // ...and away again, unseen
    void dock.offsetWidth;
    dock.style.transition = '';
    return box;
  }

  function closeCityPage() {
    if (!page || page.hidden || closing) {
      return;
    }
    closeThread(true);
    // opened from the side bar: it tucks back into the City button
    if (pageButton) {
      tuckIntoButton();
      return;
    }
    sideBarAway(false);
    mapSharpAgain(); // the map comes back sharp right away, not after the page has finished leaving
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.releaseSpin('city page');
    }
    page.style.transformOrigin = originAtThePin();
    closing = page.animate(
      [
        { transform: 'scale(1)', opacity: 1, borderRadius: '26px' },
        { transform: 'scale(0.05)', opacity: 0, borderRadius: '50%' }
      ],
      { duration: SHRINK_MS, easing: SHRINK_EASING }
    );
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK_MS });
    stopPageTimers();
    closeReelPlayer(true);
    closing.onfinish = () => {
      closing = null;
      page.hidden = true;
      backdrop.hidden = true;
      pageCity = null;
      if (lastFocus && lastFocus.focus) {
        lastFocus.focus({ preventScroll: true });
      }
    };
  }

  // closing a page that came out of the City button: it shrinks back into the button.
  // fromX: how far it had already been swiped to the right (0 or left out: not swiped)
  function tuckIntoButton(fromX = 0) {
    const button = pageButton;
    pageButton = null;
    button.classList.remove('on');
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.releaseSpin('city page');
    }
    stopPageTimers();
    closeReelPlayer(true);
    const swipedOpacity = Number(page.style.opacity || 1); // how faded the swipe had left it
    page.style.transform = ''; // measured where it sits unswiped
    page.style.opacity = '';
    const bigBox = page.getBoundingClientRect();
    const buttonBox = boxOnceTheSideBarIsBack(button);
    sideBarAway(false); // the side bar glides back in as the page shrinks into its button
    mapSharpAgain(); // the map comes back sharp right away, not after the page has finished leaving
    page.style.transformOrigin = '0 0';
    closing = page.animate(
      [
        { transform: 'translateX(' + fromX + 'px)', opacity: swipedOpacity, borderRadius: '26px' },
        { transform: shrunkOnto(bigBox, buttonBox), opacity: 0, borderRadius: '50%' }
      ],
      // a swipe glides it home slowing down as it lands; a tap on the button keeps the quick tuck
      { duration: SHRINK_MS, easing: fromX ? 'cubic-bezier(.25, .8, .25, 1)' : SHRINK_EASING }
    );
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK_MS });
    closing.onfinish = () => {
      closing = null;
      page.hidden = true;
      backdrop.hidden = true;
      pageCity = null;
    };
  }

  // the city whose ZIP codes include this one (its name), or null
  function cityNameForZip(zip) {
    for (const [name, cityPage] of Object.entries(CITY_PAGES)) {
      if (zipIsInCity(zip, cityPage)) {
        return name;
      }
    }
    return null;
  }

  // where the pin's head is, measured from the page's own top left corner (for growing and shrinking)
  function originAtThePin() {
    const pinIsThere = pagePinHead && pagePinHead.isConnected && pagePinHead.getClientRects().length > 0;
    const pageBox = page.getBoundingClientRect();
    if (!pinIsThere) {
      return 'center center';
    }
    const headBox = pagePinHead.getBoundingClientRect();
    const headX = headBox.left + headBox.width / 2 - pageBox.left;
    const headY = headBox.top + headBox.height / 2 - pageBox.top;
    return `${headX}px ${headY}px`;
  }

  /* Each city's header has its own tie-dye: three colors that swirl together (see .cp-cover in
     style.css). A city not listed here gets Norfolk's red, blue and green. */
  const TIE_DYE_COLORS = {
    Norfolk: ['255, 51, 71', '77, 159, 255', '61, 220, 151'],        // red, blue, green
    Richmond: ['155, 89, 255', '255, 176, 32', '32, 201, 190'],      // purple, amber, teal
    Miami: ['255, 64, 160', '0, 214, 230', '255, 138, 40'],          // hot pink, aqua, orange
    Orlando: ['120, 90, 255', '160, 230, 60', '64, 180, 255'],       // violet, lime, sky blue
    Tampa: ['255, 110, 40', '230, 40, 150', '255, 205, 60'],         // sunset orange, magenta, gold
    Jacksonville: ['20, 190, 170', '255, 105, 97', '80, 90, 230'],   // teal, coral, indigo
    'Florida Keys': ['0, 220, 200', '255, 120, 160', '255, 225, 70'], // turquoise, pink, sunny yellow
    "Virginia Beach": ["0, 180, 216", "255, 183, 3", "255, 92, 138"],
    "Chesapeake": ["46, 204, 113", "52, 152, 219", "241, 196, 15"],
    "Arlington": ["91, 104, 255", "255, 99, 132", "0, 200, 160"],
    "Newport News": ["0, 119, 182", "255, 166, 0", "144, 224, 239"],
    "Alexandria": ["200, 50, 70", "255, 200, 87", "60, 110, 200"],
    "Hampton": ["0, 150, 199", "255, 120, 80", "120, 220, 120"],
    "Roanoke": ["230, 57, 70", "69, 123, 157", "252, 191, 73"],
    "Portsmouth": ["255, 87, 51", "0, 168, 150", "255, 214, 102"],
    "Suffolk": ["139, 195, 74", "255, 152, 0", "121, 85, 72"],
    "Lynchburg": ["142, 68, 173", "241, 196, 15", "26, 188, 156"],
    "Fort Lauderdale": ["0, 212, 255", "255, 64, 129", "255, 214, 0"],
    "St. Petersburg": ["255, 112, 67", "0, 191, 165", "124, 77, 255"],
    "Tallahassee": ["120, 47, 64", "206, 184, 136", "0, 128, 128"],
    "Panama City": ["0, 190, 210", "255, 140, 60", "255, 220, 90"],
    "Gainesville": ["0, 85, 200", "250, 70, 22", "120, 200, 80"],
    "Pensacola": ["0, 150, 255", "255, 205, 0", "255, 90, 120"],
    "Fort Myers": ["0, 175, 150", "255, 130, 90", "250, 210, 70"],
    "Naples": ["0, 160, 220", "255, 170, 120", "160, 220, 170"],
    "Destin": ["0, 200, 180", "255, 110, 150", "255, 215, 80"]
  };

  // the header's style: the city's three tie-dye colors
  function tieDyeStyle(cityName) {
    const colors = TIE_DYE_COLORS[cityName] || TIE_DYE_COLORS.Norfolk;
    return `--dye-1: ${colors[0]}; --dye-2: ${colors[1]}; --dye-3: ${colors[2]}`;
  }

  // everything on the page, drawn fresh each time it opens
  function drawPage(city, cityPage) {
    const viewer = whoIsLooking(cityPage);
    page.innerHTML =
      `<header class="cp-cover" style="${tieDyeStyle(city.name)}">` +
        // the back arrow, top left, on the same line as the city's name
        '<button type="button" class="cp-back" aria-label="Back">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>' +
        '</button>' +

        '<div class="cp-cover-words">' +
          '<p class="cp-kicker">City Hub</p>' +
          `<h2 class="cp-title">${cityPage.fullName}, ${city.state}</h2>` +
          `<p class="cp-stats">${cityPage.sampleMemberCount ? cityPage.sampleMemberCount.toLocaleString() + ' locals · ' : ''}${cityPage.stateName}</p>` +
        '</div>' +
        '<div class="cp-membership"></div>' +
      '</header>' +
      // the top 10 pins this week, ranked: a row of tiles you can scroll sideways
      '<section class="cp-reels cp-top-pins">' +
        '<h3 class="cp-reels-title">Top pins this week</h3>' +
        '<ol class="cp-top-strip"></ol>' +
      '</section>' +
      // on a phone, tabs switch between the three parts; on a wide screen they all show at once,
      // side by side in the same order. A red dot (.cp-dot) means something new in that part.
      '<nav class="cp-tabs" role="tablist">' +
        '<button type="button" role="tab" data-part="news" aria-selected="true">News<span class="cp-dot" hidden></span></button>' +
        '<button type="button" role="tab" data-part="eat" aria-selected="false">Top Restaurants</button>' +
        '<button type="button" role="tab" data-part="board" aria-selected="false">Town Square<span class="cp-dot" hidden></span></button>' +
      '</nav>' +
      '<div class="cp-columns" data-showing="news">' +
        '<section class="cp-part cp-news" data-part="news"><h3 class="cp-part-title">Local news<span class="cp-dot" hidden></span></h3><div class="cp-news-list"><p class="cp-note">Loading the news…</p></div></section>' +
        `<section class="cp-part cp-eat" data-part="eat"><h3 class="cp-part-title">Top Restaurants <small>Voted by locals · ${monthName()}</small></h3><ol class="cp-restaurants"></ol></section>` +
        '<section class="cp-part cp-board" data-part="board"><h3 class="cp-part-title">Town Square<span class="cp-dot" hidden></span></h3><div class="cp-composer"></div><div class="cp-kind-filter" role="group" aria-label="Show"></div><ol class="cp-posts"></ol></section>' +
      '</div>';

    // the back arrow takes you back to the map, the same way a swipe does
    const backButton = page.querySelector('.cp-back');
    backButton.addEventListener('click', event => {
      event.stopPropagation();
      minimizeCityPage();
    });

    for (const tab of page.querySelectorAll('.cp-tabs button')) {
      tab.addEventListener('click', () => showPart(tab.dataset.part));
    }

    drawMembership(cityPage, viewer);
    drawComposer(city, cityPage, viewer);
    kindShowing = 'all'; // a freshly opened town square shows everything
    drawKindFilter(city, viewer);
    drawPosts(city, viewer);
    drawRestaurants(city, viewer);
    drawNews(city);
    drawTopPins(city, viewer);
    watchWhatYouLookAt();
    startPageTimers(city, viewer);
  }

  // phone tabs: show one part at a time.
  // direction: 1 slides the new part in from the right, -1 from the left, left out: no slide
  function showPart(partName, direction) {
    const columns = page.querySelector('.cp-columns');
    if (!columns || columns.dataset.showing === partName) {
      return;
    }
    if (direction === undefined) {
      const oldPlace = PART_ORDER.indexOf(columns.dataset.showing);
      const newPlace = PART_ORDER.indexOf(partName);
      direction = newPlace > oldPlace ? 1 : -1;
    }
    columns.dataset.showing = partName;
    for (const tab of page.querySelectorAll('.cp-tabs button')) {
      tab.setAttribute('aria-selected', String(tab.dataset.part === partName));
    }
    const shownPart = columns.querySelector('.cp-part[data-part="' + partName + '"]');
    if (shownPart) {
      const from = direction > 0 ? '48px' : '-48px';
      shownPart.animate(
        [{ transform: 'translateX(' + from + ')', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 260, easing: 'cubic-bezier(.2, .9, .25, 1)' }
      );
    }
  }

  /* ---------- moving between News, Top restaurants and Town square (phones) ----------
     - Press a tab and slide your finger along the tabs: each tab you pass over opens. */
  const PART_ORDER = ['news', 'eat', 'board'];
  const EDGE_GRAB_PIXELS = 30;    // a swipe starting this close to the page's left or right edge closes it

  // true when a finger at this spot (across the screen) is on the page's left or right edge
  function touchOnPageEdge(x) {
    const box = page.getBoundingClientRect();
    const nearLeft = x < box.left + EDGE_GRAB_PIXELS;
    const nearRight = x > box.right - EDGE_GRAB_PIXELS;
    return nearLeft || nearRight;
  }

  // true on a phone, where the parts are tabs (style.css shows .cp-tabs below 820px wide)
  function phoneTabsShowing() {
    const tabs = page.querySelector('.cp-tabs');
    return Boolean(tabs) && getComputedStyle(tabs).display !== 'none';
  }

  function partShowing() {
    const columns = page.querySelector('.cp-columns');
    return columns ? columns.dataset.showing : PART_ORDER[0];
  }

  // true when the finger is on a row that scrolls sideways by itself (like the filter chips)
  function onASidewaysRow(element) {
    for (let node = element; node && node !== page; node = node.parentElement) {
      const scrollsSideways = node.scrollWidth > node.clientWidth + 2 && getComputedStyle(node).overflowX !== 'visible';
      if (scrollsSideways) {
        return true;
      }
    }
    return false;
  }

  function followDragAcrossTabs() {
    let dragging = false;
    page.addEventListener('pointerdown', event => {
      dragging = Boolean(event.target.closest('.cp-tabs button'));
    });
    page.addEventListener('pointermove', event => {
      if (!dragging) {
        return;
      }
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const tab = under && under.closest('.cp-tabs button');
      if (tab) {
        showPart(tab.dataset.part);
      }
    });
    const stopDragging = () => {
      dragging = false;
    };
    page.addEventListener('pointerup', stopDragging);
    page.addEventListener('pointercancel', stopDragging);
  }

  // the badge under the city's name: are you a local here?
  function drawMembership(cityPage, viewer) {
    const box = page.querySelector('.cp-membership');
    if (viewer === 'local') {
      box.innerHTML = `<span class="cp-badge cp-badge-local">${CHECK_ICON}You’re a local</span>`;
    } else if (viewer === 'visitor') {
      box.innerHTML = `<span class="cp-badge">${LOCK_ICON}Visiting · only locals can post and vote</span>`;
    } else {
      box.innerHTML = `<span class="cp-badge">${LOCK_ICON}Sign up to join your city’s page</span>`;
    }
  }

  /* ---------- the city board ---------- */

  // the box to write a post (locals only; everyone else sees why they can't)
  function drawComposer(city, cityPage, viewer) {
    const box = page.querySelector('.cp-composer');
    if (viewer !== 'local') {
      const why = viewer === 'visitor'
        ? `Only people who live in ${cityPage.fullName} can post here.`
        : `Sign up with a ${cityPage.fullName} ZIP code to post here.`;
      box.innerHTML = `<p class="cp-locked">${LOCK_ICON}<span>${why}</span></p>`;
      return;
    }
    const person = signedInPerson();
    const kindChoices = Object.entries(POST_KINDS)
      .map(([kind, info]) => `<option value="${kind}">${info.label}</option>`)
      .join('');
    const neighborhoodChoices = cityPage.neighborhoods
      .map(name => `<option>${name}</option>`)
      .join('');
    box.innerHTML =
      '<form class="cp-write">' +
        `<div class="cp-write-top">${avatarHtml(person.name || person.handle || 'You')}` +
        `<textarea name="text" rows="2" maxlength="500" placeholder="What’s happening in ${cityPage.fullName}?" required></textarea></div>` +
        '<div class="cp-write-bottom">' +
          `<select name="kind" aria-label="Kind of post">${kindChoices}</select>` +
          `<select name="neighborhood" aria-label="Your neighborhood">${neighborhoodChoices}</select>` +
          '<button class="cp-post-button" type="submit">Post</button>' +
        '</div>' +
      '</form>';
    box.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.target);
      const text = String(form.get('text') || '').trim();
      if (!text) {
        return;
      }
      const yourPosts = readSaved(city.name, 'posts', []);
      yourPosts.unshift({
        id: 'mine-' + Date.now(),
        name: person.name || person.handle || 'You',
        neighborhood: form.get('neighborhood'),
        kind: form.get('kind'),
        postedAt: Date.now(),
        text,
        likes: 0,
        replies: [],
        isMine: true
      });
      writeSaved(city.name, 'posts', yourPosts);
      // your own post never gets a red dot
      markIdsSeen(city.name, 'seenPosts', [yourPosts[0].id]);
      event.target.reset();
      drawPosts(city, viewer);
    });
  }

  // every post, newest first: yours (kept in this browser) and the samples
  function allPosts(city) {
    const openedAt = Date.now();
    const yourPosts = readSaved(city.name, 'posts', []);
    const samples = (SAMPLE_POSTS[city.name] || []).map(post => ({
      ...post,
      postedAt: openedAt - post.minutesAgo * 60 * 1000,
      replies: post.replies.map(reply => ({ ...reply, postedAt: openedAt - reply.minutesAgo * 60 * 1000 }))
    }));
    const lateSample = LATE_SAMPLE_POST[city.name];
    const lateArrivedAt = readSaved(city.name, 'lateArrivedAt', null);
    if (lateSample && lateArrivedAt) {
      samples.push({ ...lateSample, postedAt: lateArrivedAt });
    }
    const yourReplies = readSaved(city.name, 'replies', {});
    const posts = [...yourPosts, ...samples];
    for (const post of posts) {
      const added = yourReplies[post.id] || [];
      post.replies = [...post.replies, ...added];
    }
    posts.sort((first, second) => second.postedAt - first.postedAt);
    return posts;
  }

  /* the filter buttons over the town square: All, Questions, Recommendations, Announcements... */
  let kindShowing = 'all';
  function drawKindFilter(city, viewer) {
    const box = page.querySelector('.cp-kind-filter');
    const choices = [['all', 'All'], ...Object.entries(POST_KINDS).map(([kind, info]) => [kind, info.plural])];
    box.innerHTML = choices
      .map(([kind, name]) => `<button type="button" data-kind="${kind}" aria-pressed="${kind === kindShowing}">${name}</button>`)
      .join('');
    for (const button of box.querySelectorAll('button')) {
      button.addEventListener('click', () => {
        kindShowing = button.dataset.kind;
        drawKindFilter(city, viewer);
        drawPosts(city, viewer);
      });
    }
  }

  function drawPosts(city, viewer) {
    const list = page.querySelector('.cp-posts');
    list.innerHTML = '';
    const reported = new Set(readSaved(city.name, 'reported', []));
    showingPosts = [];
    for (const post of allPosts(city)) {
      if (reported.has(post.id)) {
        continue;
      }
      const otherKind = kindShowing !== 'all' && post.kind !== kindShowing;
      if (otherKind) {
        continue;
      }
      showingPosts.push(post);
      list.appendChild(makePostCard(city, post, viewer));
    }
    if (showingPosts.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'cp-empty';
      empty.textContent = kindShowing === 'all'
        ? 'No posts yet. Locals, be the first to post here.'
        : 'Nothing here yet.';
      list.appendChild(empty);
    }
    updateDots(city);
  }

  function makePostCard(city, post, viewer) {
    const kind = POST_KINDS[post.kind] || POST_KINDS.tip;
    const liked = new Set(readSaved(city.name, 'liked', []));
    const youLikedIt = liked.has(post.id);
    const likeCount = post.likes + (youLikedIt ? 1 : 0);

    const card = document.createElement('li');
    card.className = 'cp-post';
    card.innerHTML =
      '<div class="cp-post-top">' +
        avatarHtml(post.name) +
        '<div class="cp-who">' +
          `<b>${escapeHtml(post.name)}</b> ${LOCAL_TAG}` +
          `<small>${escapeHtml(post.neighborhood)} · ${howLongAgo(post.postedAt)}</small>` +
        '</div>' +
        `<span class="cp-kind" style="--kind-color:${kind.color}">${kind.label}</span>` +
      '</div>' +
      `<p class="cp-text">${escapeHtml(post.text)}</p>` +
      '<div class="cp-actions">' +
        `<span class="cp-like-group"><button type="button" class="cp-like${youLikedIt ? ' on' : ''}" aria-pressed="${youLikedIt}" aria-label="Like">${HEART_ICON}</button>` +
        `<button type="button" class="cp-like-count" aria-expanded="false" aria-label="See who liked this">${likeCount}</button></span>` +
        `<button type="button" class="cp-replies-button" aria-expanded="false">${REPLY_ICON}<span>${repliesLabel(post.replies.length)}</span></button>` +
        `<button type="button" class="cp-report" aria-label="Report this post">${FLAG_ICON}</button>` +
      '</div>';

    // like (locals only)
    card.querySelector('.cp-like').addEventListener('click', () => {
      if (viewer !== 'local') {
        showMessage('Only locals can like posts here.');
        return;
      }
      const likedNow = new Set(readSaved(city.name, 'liked', []));
      if (likedNow.has(post.id)) {
        likedNow.delete(post.id);
      } else {
        likedNow.add(post.id);
      }
      writeSaved(city.name, 'liked', [...likedNow]);
      // the like count changes in place (the post stays open if it was)
      const likedItNow = likedNow.has(post.id);
      const heart = card.querySelector('.cp-like');
      heart.classList.toggle('on', likedItNow);
      heart.setAttribute('aria-pressed', String(likedItNow));
      card.querySelector('.cp-like-count').textContent = String(post.likes + (likedItNow ? 1 : 0));
      if (card.dataset.open === 'likes') {
        openPostInPlace(city, post, viewer, card, 'likes', true);
      }
    });

    // the number of likes: the post grows to show who liked it
    card.querySelector('.cp-like-count').addEventListener('click', () => openPostInPlace(city, post, viewer, card, 'likes'));
    // tapping the post (or its replies button): the post grows to show its thread under it
    card.querySelector('.cp-replies-button').addEventListener('click', () => openPostInPlace(city, post, viewer, card, 'replies'));
    card.addEventListener('click', event => {
      const tappedAButton = event.target.closest('button, a, input, select, textarea');
      const tappedInsideTheOpenPart = event.target.closest('.cp-post-more');
      if (!tappedAButton && !tappedInsideTheOpenPart) {
        openPostInPlace(city, post, viewer, card, 'replies');
      }
    });

    // report the post, or the person who posted it (app.js's report window: what, then why).
    // Once it's reported, the post goes away for you while it's looked at.
    card.querySelector('.cp-report').addEventListener('click', () => {
      const hidePost = () => {
        const reportedNow = new Set(readSaved(city.name, 'reported', []));
        reportedNow.add(post.id);
        writeSaved(city.name, 'reported', [...reportedNow]);
        card.remove();
      };
      reportSomething('post', post.name, hidePost);
    });
    return card;
  }

  /* ---------- a post, opened in place ----------
     Tapping a post on the town square makes that post grow, right where it is, to show its
     thread under it (the replies, and the reply box for locals). Tapping the number of likes
     makes it grow to show who liked it instead, in a list that scrolls. Tapping the post again
     (or the same button) shrinks it back. One post is open at a time. */
  const POST_GROW_MS = 320;
  const MOST_LIKES_LISTED = 80;

  // what: 'replies' or 'likes'. redraw: just refresh what's showing (no opening or closing)
  function openPostInPlace(city, post, viewer, card, what, redraw) {
    const alreadyShowing = card.dataset.open === what;
    if (alreadyShowing && !redraw) {
      closePostInPlace(card);
      return;
    }
    // only one post open at a time
    for (const other of page.querySelectorAll('.cp-post.open')) {
      if (other !== card) {
        closePostInPlace(other);
      }
    }
    let more = card.querySelector('.cp-post-more');
    const heightBefore = more ? more.offsetHeight : 0;
    if (!more) {
      more = document.createElement('div');
      more.className = 'cp-post-more';
      card.appendChild(more);
    }
    if (what === 'likes') {
      more.innerHTML = likesHtml(city, post);
    } else {
      // the same insides the thread used: its count, its replies and the reply box
      more.innerHTML =
        '<div class="cp-thread-scroll">' +
          '<h4 class="cp-thread-count"></h4>' +
          '<ol class="cp-thread-replies"></ol>' +
        '</div>' +
        '<div class="cp-thread-write"></div>';
      drawThreadReplies(more, post);
      drawThreadComposer(city, post, viewer, more, card);
    }
    card.dataset.open = what;
    card.classList.add('open');
    card.querySelector('.cp-like-count').setAttribute('aria-expanded', String(what === 'likes'));
    card.querySelector('.cp-replies-button').setAttribute('aria-expanded', String(what === 'replies'));
    if (redraw) {
      return;
    }
    // grow open smoothly, then keep the post in view
    const heightAfter = more.scrollHeight;
    more.animate(
      [{ height: heightBefore + 'px', opacity: heightBefore ? 1 : 0 }, { height: heightAfter + 'px', opacity: 1 }],
      { duration: POST_GROW_MS, easing: 'cubic-bezier(.2, .9, .25, 1)' }
    );
    setTimeout(() => card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), POST_GROW_MS);
  }

  function closePostInPlace(card) {
    const more = card.querySelector('.cp-post-more');
    delete card.dataset.open;
    card.classList.remove('open');
    const countButton = card.querySelector('.cp-like-count');
    if (countButton) {
      countButton.setAttribute('aria-expanded', 'false');
    }
    const repliesButton = card.querySelector('.cp-replies-button');
    if (repliesButton) {
      repliesButton.setAttribute('aria-expanded', 'false');
    }
    if (!more) {
      return;
    }
    const shrinking = more.animate(
      [{ height: more.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
      { duration: POST_GROW_MS * 0.8, easing: 'cubic-bezier(.4, 0, .2, 1)' }
    );
    shrinking.onfinish = () => more.remove();
  }

  /* Who liked a post. FOR NOW the sample posts only have a number of likes, so the names are
     made up from the lists below, the same names each time for the same post. You're first if
     you liked it. */
  const LIKER_FIRST_NAMES = ['Ava', 'Jalen', 'Maria', 'Tyler', 'Destiny', 'Noah', 'Brianna', 'Marcus', 'Sofia', 'Andre',
    'Hannah', 'Malik', 'Grace', 'Diego', 'Tasha', 'Owen', 'Imani', 'Lucas', 'Zoe', 'Jamal'];
  const LIKER_LAST_NAMES = ['Brooks', 'Nguyen', 'Carter', 'Reyes', 'Bell', 'Patel', 'Howard', 'Kim', 'Watson', 'Lopez',
    'Greene', 'Murphy', 'Ford', 'Diaz', 'Hughes', 'Price', 'Long', 'Ross', 'Ward', 'James'];

  function likesHtml(city, post) {
    const liked = new Set(readSaved(city.name, 'liked', []));
    const youLikedIt = liked.has(post.id);
    const total = post.likes + (youLikedIt ? 1 : 0);
    const names = [];
    if (youLikedIt) {
      const person = signedInPerson();
      names.push(person.name || person.handle || 'You');
    }
    // a starting point picked from the post's id, so each post has its own list
    let seed = 0;
    for (const letter of String(post.id)) {
      seed += letter.charCodeAt(0);
    }
    const howMany = Math.min(post.likes, MOST_LIKES_LISTED);
    for (let index = 0; index < howMany; index++) {
      const first = LIKER_FIRST_NAMES[(seed + index) % LIKER_FIRST_NAMES.length];
      const last = LIKER_LAST_NAMES[(seed * 3 + index * 7) % LIKER_LAST_NAMES.length];
      names.push(first + ' ' + last);
    }
    let html = '<h4 class="cp-thread-count">' + total + (total === 1 ? ' like' : ' likes') + '</h4>';
    if (total === 0) {
      html += '<p class="cp-note">No likes yet.</p>';
      return html;
    }
    html += '<ol class="cp-likes-list">';
    for (const name of names) {
      html += '<li>' + avatarHtml(name) + '<b>' + escapeHtml(name) + '</b> ' + LOCAL_TAG + '</li>';
    }
    const notListed = total - names.length;
    if (notListed > 0) {
      html += '<li class="cp-likes-more">and ' + notListed.toLocaleString() + ' more</li>';
    }
    html += '</ol>';
    return html;
  }

  /* ---------- a post's thread ----------
     Tapping a post on the town square opens its thread: a window that glides up and out of the
     post itself. The post sits at the top, the replies run down under it along a thread line,
     and locals can add to the discussion at the bottom. Closing it glides back into the post. */
  const THREAD_GLIDE_MS = 380;
  const THREAD_EASING = 'cubic-bezier(.22, 1, .36, 1)';
  let threadWindow = null;   // the open thread, or null
  let threadCard = null;     // the post on the town square it came out of

  // where the thread window sits: over the city page, a little inside its edges
  function threadBox() {
    const pageBox = page.getBoundingClientRect();
    const INSET = 10;
    return {
      left: pageBox.left + INSET,
      top: pageBox.top + INSET,
      width: pageBox.width - INSET * 2,
      height: pageBox.height - INSET * 2
    };
  }

  // the move that makes the window look like it's sitting exactly on the post
  function sittingOn(windowBox, cardBox) {
    const moveX = cardBox.left - windowBox.left;
    const moveY = cardBox.top - windowBox.top;
    const scaleX = cardBox.width / windowBox.width;
    const scaleY = cardBox.height / windowBox.height;
    return `translate(${moveX}px, ${moveY}px) scale(${scaleX}, ${scaleY})`;
  }

  function openThread(city, post, viewer, card) {
    closeThread(true);
    threadCard = card;
    const kind = POST_KINDS[post.kind] || POST_KINDS.tip;
    const win = document.createElement('section');
    win.className = 'cp-thread';
    win.setAttribute('role', 'dialog');
    win.setAttribute('aria-label', `Thread: ${post.name}'s post`);
    win.innerHTML =
      '<header class="cp-thread-top">' +
        '<button type="button" class="cp-thread-back" aria-label="Back to the town square">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
        '<b>Thread</b>' +
        `<span class="cp-kind" style="--kind-color:${kind.color}">${kind.label}</span>` +
      '</header>' +
      '<div class="cp-thread-scroll">' +
        '<article class="cp-thread-post">' +
          '<div class="cp-post-top">' +
            avatarHtml(post.name) +
            '<div class="cp-who">' +
              `<b>${escapeHtml(post.name)}</b> ${LOCAL_TAG}` +
              `<small>${escapeHtml(post.neighborhood)} · ${howLongAgo(post.postedAt)}</small>` +
            '</div>' +
          '</div>' +
          `<p class="cp-text">${escapeHtml(post.text)}</p>` +
        '</article>' +
        '<h4 class="cp-thread-count"></h4>' +
        '<ol class="cp-thread-replies"></ol>' +
      '</div>' +
      '<div class="cp-thread-write"></div>';
    document.body.appendChild(win);
    threadWindow = win;

    const box = threadBox();
    win.style.left = box.left + 'px';
    win.style.top = box.top + 'px';
    win.style.width = box.width + 'px';
    win.style.height = box.height + 'px';
    drawThreadReplies(win, post);
    drawThreadComposer(city, post, viewer, win, card);
    win.querySelector('.cp-thread-back').addEventListener('click', () => closeThread(false));

    // glide up and out of the post
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion) {
      const from = sittingOn(box, card.getBoundingClientRect());
      win.animate([
        { transform: from, opacity: 0.5, borderRadius: '18px' },
        { transform: 'none', opacity: 1, borderRadius: '22px' }
      ], { duration: THREAD_GLIDE_MS, easing: THREAD_EASING });
      // the insides fade in as it opens, so the words are never seen squashed
      for (const part of win.children) {
        part.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }],
          { duration: THREAD_GLIDE_MS, easing: 'ease-out' });
      }
    }
  }

  // atOnce: just take it away (another thread is opening, or the page is closing)
  function closeThread(atOnce) {
    const win = threadWindow;
    if (!win) {
      return;
    }
    threadWindow = null;
    const card = threadCard;
    threadCard = null;
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cardStillThere = card && card.isConnected && card.getBoundingClientRect().height > 0;
    if (atOnce || reduceMotion || !cardStillThere) {
      win.remove();
      return;
    }
    // glide back down into the post it came from
    const to = sittingOn(threadBox(), card.getBoundingClientRect());
    for (const part of win.children) {
      part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: THREAD_GLIDE_MS * 0.4, fill: 'forwards' });
    }
    const glide = win.animate([
      { transform: 'none', opacity: 1 },
      { transform: to, opacity: 0.4 }
    ], { duration: THREAD_GLIDE_MS, easing: THREAD_EASING, fill: 'forwards' });
    glide.onfinish = () => win.remove();
  }

  function drawThreadReplies(win, post) {
    const count = post.replies.length;
    win.querySelector('.cp-thread-count').textContent = count === 0
      ? 'No replies yet. Start the discussion.'
      : repliesLabel(count);
    const list = win.querySelector('.cp-thread-replies');
    list.innerHTML = '';
    for (const reply of post.replies) {
      const row = document.createElement('li');
      row.className = 'cp-reply';
      row.innerHTML =
        avatarHtml(reply.name) +
        '<div>' +
          `<b>${escapeHtml(reply.name)}</b> ${LOCAL_TAG} <small>${escapeHtml(reply.neighborhood)} · ${howLongAgo(reply.postedAt)}</small>` +
          `<p>${escapeHtml(reply.text)}</p>` +
        '</div>';
      list.appendChild(row);
    }
  }

  // the reply box at the bottom of the thread (locals only)
  function drawThreadComposer(city, post, viewer, win, card) {
    const box = win.querySelector('.cp-thread-write');
    if (viewer !== 'local') {
      box.innerHTML = `<p class="cp-locked">${LOCK_ICON}<span>Only locals can reply.</span></p>`;
      return;
    }
    const form = document.createElement('form');
    form.className = 'cp-reply-write';
    form.innerHTML =
      '<input name="text" maxlength="300" placeholder="Add to the discussion…" autocomplete="off" required>' +
      '<button type="submit">Reply</button>';
    form.addEventListener('submit', event => {
      event.preventDefault();
      const text = String(new FormData(form).get('text') || '').trim();
      if (!text) {
        return;
      }
      const person = signedInPerson();
      const reply = {
        name: person.name || person.handle || 'You',
        neighborhood: CITY_PAGES[city.name].fullName,
        postedAt: Date.now(),
        text
      };
      const yourReplies = readSaved(city.name, 'replies', {});
      yourReplies[post.id] = [...(yourReplies[post.id] || []), reply];
      writeSaved(city.name, 'replies', yourReplies);
      post.replies = [...post.replies, reply];
      // the post on the town square shows the new count too
      const countOnCard = card.querySelector('.cp-replies-button span');
      if (countOnCard) {
        countOnCard.textContent = repliesLabel(post.replies.length);
      }
      drawThreadReplies(win, post);
      form.reset();
      // scroll down to the new reply
      const scroller = win.querySelector('.cp-thread-scroll');
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
    });
    box.appendChild(form);
  }


  function repliesLabel(count) {
    if (count === 0) {
      return 'Reply';
    }
    if (count === 1) {
      return '1 reply';
    }
    return `${count} replies`;
  }

  /* ---------- top restaurants ---------- */

  function drawRestaurants(city, viewer) {
    const list = page.querySelector('.cp-restaurants');
    const myVote = readSaved(city.name, 'vote', null);
    const votedThisMonth = myVote && myVote.month === thisMonth() ? myVote.restaurantId : null;

    // the counts, with your vote added, highest first
    const ranked = (RESTAURANTS[city.name] || []).map(place => ({
      ...place,
      votes: place.sampleVotes + (place.id === votedThisMonth ? 1 : 0)
    }));
    ranked.sort((first, second) => second.votes - first.votes);
    const mostVotes = ranked.length > 0 ? ranked[0].votes : 1;

    list.innerHTML = '';
    ranked.forEach((place, index) => {
      const isMyPick = place.id === votedThisMonth;
      const row = document.createElement('li');
      row.className = 'cp-restaurant' + (isMyPick ? ' picked' : '');
      const barWidth = Math.round((place.votes / mostVotes) * 100);
      row.innerHTML =
        `<span class="cp-rank">${index + 1}</span>` +
        '<div class="cp-place">' +
          `<b>${escapeHtml(place.name)}</b>` +
          `<small>${escapeHtml(place.kind)}</small>` +
          `<span class="cp-bar"><span style="width:${barWidth}%"></span></span>` +
        '</div>' +
        '<div class="cp-vote-side">' +
          `<span class="cp-votes">${place.votes.toLocaleString()}</span>` +
          `<button type="button" class="cp-vote${isMyPick ? ' on' : ''}">${isMyPick ? 'Your pick' : 'Vote'}</button>` +
        '</div>';
      row.querySelector('.cp-vote').addEventListener('click', () => {
        if (viewer !== 'local') {
          showMessage('Only locals can vote for their city’s top restaurants.');
          return;
        }
        // one vote a month: voting again moves your vote
        writeSaved(city.name, 'vote', { month: thisMonth(), restaurantId: place.id });
        drawRestaurants(city, viewer);
      });
      list.appendChild(row);
    });

    const note = document.createElement('li');
    note.className = 'cp-note';
    if (ranked.length === 0) {
      note.textContent = 'No votes yet this month. Locals pick the top restaurants here.';
    } else if (viewer === 'local') {
      note.textContent = 'You get one vote a month. Tap another place to move it.';
    } else {
      note.textContent = 'Locals get one vote a month.';
    }
    list.appendChild(note);
  }

  /* ---------- local news (from city-news.js) ---------- */

  const MOST_NEWS_STORIES = 25; // stories in the news list

  async function drawNews(city) {
    const box = page.querySelector('.cp-news-list');
    const news = window.PinsCityNews;
    if (!news) {
      box.innerHTML = '<p class="cp-note">The news isn’t available right now.</p>';
      return;
    }
    try {
      // all of it in one list, newest first: local headlines, breaking news, traffic and roads,
      // and community announcements (each story only once)
      const sections = await news.loadNewsSections(city);
      if (pageCity !== city) {
        return; // closed (or another city opened) while it loaded
      }
      const allStories = [].concat(sections.breaking, sections.local, sections.traffic, sections.community);
      const timeOf = story => (story.publishedAt ? story.publishedAt.getTime() : 0);
      allStories.sort((first, second) => timeOf(second) - timeOf(first));
      showingHeadlines = allStories.slice(0, MOST_NEWS_STORIES);
      const scrolledTo = box.scrollTop;
      box.innerHTML = '';
      if (!showingHeadlines.length) {
        const note = document.createElement('p');
        note.className = 'cp-note';
        note.textContent = 'No news right now.';
        box.appendChild(note);
      } else {
        const list = document.createElement('ol');
        list.className = 'cn-list';
        for (const headline of showingHeadlines) {
          list.appendChild(news.makeHeadlineRow(headline, false));
        }
        box.appendChild(list);
      }
      box.appendChild(news.makeLocalSiteLinks(city, 'More local news'));
      box.scrollTop = scrolledTo;
      updateDots(city);
    } catch (problem) {
      if (pageCity !== city) {
        return;
      }
      box.innerHTML = '<p class="cp-note">Couldn’t load the headlines right now. Try these local news sites:</p>';
      box.appendChild(news.makeLocalSiteLinks(city, ''));
    }
  }

  /* ---------- reels and top pins ---------- */

  // who to credit for a sample video (place-videos.js) or picture (PHOTO_CREDITS), or null
  function creditFor(src) {
    if (PHOTO_CREDITS[src]) {
      return PHOTO_CREDITS[src];
    }
    const videosByPlace = window.PLACE_VIDEOS || {};
    for (const list of Object.values(videosByPlace)) {
      for (const video of list) {
        if (video.src === src) {
          return video;
        }
      }
    }
    return null;
  }

  // a pin's picture or video, for a tile (videos play quietly by themselves)
  function mediaHtml(pin, forATile) {
    if (pin.media === 'video') {
      const sound = forATile ? ' muted' : '';
      // the tile watcher gives it its video when it comes near the screen (see loadMedia)
      return `<video data-media="${pin.src}"${sound} loop playsinline preload="metadata"></video>`;
    }
    return `<img data-media="${pin.src}" alt="">`;
  }

  // true when at least half of a tile is on screen
  function tileIsShowing(tile) {
    const box = tile.getBoundingClientRect();
    const shownWidth = Math.min(box.right, innerWidth) - Math.max(box.left, 0);
    const shownHeight = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0);
    return shownWidth > box.width / 2 && shownHeight > box.height / 2;
  }

  // tiles that have a video: they play while they're on screen, and stop when they're not
  // Tiles load their picture or video when they come near the screen, and let go of it when they
  // go far off (so a long row doesn't fill the phone's memory). Videos play while on screen.
  const tileWatchers = new Map();   // each row of tiles → its watchers (replaced when the row is redrawn)
  function playTilesWhileShowing(holder) {
    if (!('IntersectionObserver' in window)) {
      for (const tile of holder.querySelectorAll('.cp-reel-tile')) {
        loadMedia(tile);
      }
      return;
    }
    const oldWatchers = tileWatchers.get(holder);
    if (oldWatchers) {
      oldWatchers.forEach(watcher => watcher.disconnect());
    }
    const playerIsOpen = () => reelPlayer && !reelPlayer.hidden;
    const nearWatcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && !playerIsOpen()) {
          loadMedia(entry.target);
        } else if (!entry.isIntersecting) {
          unloadMedia(entry.target);
        }
      }
    }, { root: holder, rootMargin: '0px 100%' }); // the row's width more to either side
    const playWatcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const video = entry.target.querySelector('video');
        if (!video) {
          continue;
        }
        if (entry.isIntersecting && !playerIsOpen()) {
          loadMedia(entry.target);
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      }
    }, { root: page, threshold: 0.5 });
    for (const tile of holder.querySelectorAll('.cp-reel-tile')) {
      nearWatcher.observe(tile);
      playWatcher.observe(tile);
    }
    tileWatchers.set(holder, [nearWatcher, playWatcher]);
  }

  // Top pins this week: ranked 1 to 10
  function drawTopPins(city, viewer) {
    const strip = page.querySelector('.cp-top-strip');
    const topPins = topPinsThisWeek(city);
    strip.innerHTML = '';
    if (topPins.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'cp-empty';
      empty.textContent = 'No pins here this week yet. Pin in around the city to get on the list.';
      strip.appendChild(empty);
      return;
    }
    topPins.forEach((pin, index) => {
      const row = document.createElement('li');
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'cp-reel-tile cp-top-tile';
      tile.setAttribute('aria-label', `Number ${index + 1}: ${pin.name}'s pin at ${pin.place}, ${pin.likes} likes`);
      tile.innerHTML =
        mediaHtml(pin, true) +
        '<span class="cp-reel-shade"></span>' +
        `<span class="cp-rank-big">${index + 1}</span>` +
        (pin.media === 'video' ? '<span class="cp-media-tag">▶ Reel</span>' : '') +
        `<span class="cp-reel-words"><b>📍 ${escapeHtml(pin.place)}</b>` +
        `<small>${HEART_ICON}${pin.likes.toLocaleString()}</small></span>`;
      tile.addEventListener('click', () => openReelPlayer(city, viewer, topPins, index, tile));
      row.appendChild(tile);
      strip.appendChild(row);
    });
    playTilesWhileShowing(strip);
  }

  let reelPlayer = null;      // the full-screen player
  let reelWatcher = null;     // plays the video that's on screen
  let reelSoundOff = false;   // the mute button on a reel turns the sound off for every reel after it too

  // the round mute button in a reel's bottom right corner (like Instagram's); the CSS cross-fades its icons
  const REEL_SOUND_ON_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const REEL_SOUND_OFF_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  function reelMuteButtonHtml() {
    return '<button type="button" class="media-mute cp-reel-mute" aria-label="Turn the sound off">' +
      `<span class="mm-icon mm-on">${REEL_SOUND_ON_ICON}</span><span class="mm-icon mm-off">${REEL_SOUND_OFF_ICON}</span></button>`;
  }

  // the mute button on one reel shows whether its sound is off
  function showReelSound(fullReel, soundOff) {
    const button = fullReel.querySelector('.cp-reel-mute');
    if (!button) {
      return;
    }
    button.classList.toggle('muted', soundOff);
    button.setAttribute('aria-label', soundOff ? 'Turn the sound on' : 'Turn the sound off');
  }
  let likesChanged = false;   // a like in the player: the top 10 gets redrawn when it closes

  function makeReelPlayer() {
    reelPlayer = document.createElement('section');
    reelPlayer.className = 'cp-reel-player';
    reelPlayer.hidden = true;
    reelPlayer.setAttribute('aria-label', 'Top pins this week');
    // a back arrow top left, and a swipe right (or left) closes it too, like Instagram. On a computer, Esc does.
    reelPlayer.tabIndex = -1;
    // a back arrow in the top left corner (swiping sideways still works too)
    reelPlayer.innerHTML = '<div class="cp-reel-feed"></div>' +
      '<button type="button" class="prof-back cp-reel-back" aria-label="Back to the City Hub">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>';
    reelPlayer.querySelector('.cp-reel-back').addEventListener('click', event => {
      event.stopPropagation();
      closeReelPlayer(false, true);
    });
    const feed = reelPlayer.querySelector('.cp-reel-feed');
    feed.addEventListener('scroll', () => keepOnlyNearbyReelsBuilt(feed), { passive: true });
    reelPlayer.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeReelPlayer(false, true);
      }
    });
    document.body.appendChild(reelPlayer);
    followEdgeSwipe();
  }

  /* ---------- swiping back from the left edge ----------
     Like a phone's back gesture: put your thumb on the left edge of a reel and drag across.
     The reel follows your finger, getting a little smaller. Let go far enough over and it
     shrinks back into its tile on the city page; let go early and it springs back. */
  const SWIPE_FAR_ENOUGH = 0.18;    // share of the screen's width that counts as "far enough"
  let reelTopPinCount = 0;          // how many of the reels are the top pins (the rest are "keep exploring")
  let reelFromTile = null;          // the tile the player was opened from

  /* Swiping a reel away, made to feel like Instagram's:
       - the reel follows your finger exactly (drawn once per screen frame, on the graphics chip)
       - as it moves it shrinks a little and its corners round off, so it turns into a card
       - a quick flick closes it even if it only went a little way
       - letting go glides it back down into its tile, slowing gently as it lands;
         not far enough and it settles back into full screen */
  const FLICK_SPEED = 0.45;          // pixels per millisecond sideways that count as a flick
  const FLICK_SHORTEST = 24;         // even a flick has to move at least this far
  const CARD_CORNER = 28;            // how round the corners get while you hold it
  function followEdgeSwipe() {
    let start = null;     // where the finger went down, while it might be a swipe away
    let dragged = 0;      // how far across it has gone
    let draggedDown = 0;  // and up or down (it follows a little)
    let lastMove = null;  // the last finger position and time, to tell how fast it's going
    let speed = 0;        // sideways speed, in pixels per millisecond
    let frameWaiting = false;

    function drawDrag() {
      frameWaiting = false;
      if (!start) {
        return;
      }
      const width = reelPlayer.offsetWidth;
      const share = Math.min(1, Math.abs(dragged) / width);
      const scale = 1 - share * 0.22;
      const corner = Math.min(1, share * 6) * CARD_CORNER;
      reelPlayer.style.transform = `translate3d(${dragged}px, ${draggedDown * 0.35}px, 0) scale(${scale.toFixed(4)})`;
      reelPlayer.style.clipPath = `inset(0px 0px 0px 0px round ${corner.toFixed(1)}px)`;
    }

    reelPlayer.addEventListener('touchstart', event => {
      // a sideways swipe from anywhere on the reel (either way) takes you back, like Instagram
      const touch = event.touches[0];
      start = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
      dragged = 0;
      draggedDown = 0;
      speed = 0;
      lastMove = start ? { x: touch.clientX, time: event.timeStamp } : null;
    }, { passive: true });

    reelPlayer.addEventListener('touchmove', event => {
      if (!start) {
        return;
      }
      const touch = event.touches[0];
      const across = touch.clientX - start.x;
      const down = touch.clientY - start.y;
      const goingUpOrDown = Math.abs(down) > Math.abs(across) && dragged === 0;
      if (goingUpOrDown) {
        start = null; // it's a scroll to the next reel, not a swipe back
        return;
      }
      const SIDEWAYS_START = 8; // a few pixels sideways before it follows (so taps stay taps)
      if (dragged === 0 && Math.abs(across) < SIDEWAYS_START) {
        return;
      }
      event.preventDefault(); // the feed doesn't scroll while you swipe back
      if (dragged === 0) {
        reelPlayer.style.willChange = 'transform, clip-path';
        reelPlayer.getAnimations().forEach(running => running.cancel());
      }
      dragged = across;
      draggedDown = down;
      // how fast the finger is going right now (smoothed a little, so one jumpy reading doesn't count)
      const timePassed = Math.max(1, event.timeStamp - lastMove.time);
      const speedNow = (touch.clientX - lastMove.x) / timePassed;
      speed = speed * 0.4 + speedNow * 0.6;
      lastMove = { x: touch.clientX, time: event.timeStamp };
      if (!frameWaiting) {
        frameWaiting = true;
        requestAnimationFrame(drawDrag);
      }
    }, { passive: false });

    const letGo = () => {
      if (!start) {
        return;
      }
      if (dragged !== 0) {
        drawDrag(); // the last finger position, drawn now so the reel leaves from exactly there
      }
      start = null;
      if (dragged === 0) {
        return;
      }
      const farEnough = Math.abs(dragged) > reelPlayer.offsetWidth * SWIPE_FAR_ENOUGH;
      const flickedTheSameWay = Math.sign(speed) === Math.sign(dragged);
      const flicked = flickedTheSameWay && Math.abs(speed) > FLICK_SPEED && Math.abs(dragged) > FLICK_SHORTEST;
      if (farEnough || flicked) {
        closeReelPlayer(false, true);
        return;
      }
      // not far enough: it settles back into full screen
      const fromTransform = reelPlayer.style.transform;
      const fromClip = reelPlayer.style.clipPath || 'inset(0px 0px 0px 0px round 0px)';
      reelPlayer.style.transform = '';
      reelPlayer.style.clipPath = '';
      reelPlayer.animate(
        [
          { transform: fromTransform, clipPath: fromClip },
          { transform: 'translate3d(0px, 0px, 0) scale(1)', clipPath: 'inset(0px 0px 0px 0px round 0px)' }
        ],
        { duration: 340, easing: 'cubic-bezier(.2, .9, .25, 1)' }
      ).onfinish = () => {
        reelPlayer.style.willChange = '';
      };
    };
    reelPlayer.addEventListener('touchend', letGo);
    reelPlayer.addEventListener('touchcancel', letGo);
  }

  // the tile a reel goes back into: its own tile in the top pins, or else the one it was opened from
  function tileForReelOnScreen() {
    const feed = reelPlayer.querySelector('.cp-reel-feed');
    const reelNumber = Math.round(feed.scrollTop / Math.max(1, feed.clientHeight));
    const topTiles = page ? page.querySelectorAll('.cp-top-strip .cp-top-tile') : [];
    const isATopPin = reelNumber < reelTopPinCount && topTiles[reelNumber];
    const tile = isATopPin ? topTiles[reelNumber] : reelFromTile;
    if (tile && tile.isConnected) {
      // bring it into view in the row first, so the reel has somewhere to land
      tile.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
      return tile;
    }
    return null;
  }

  /* How the full-screen player looks sitting exactly on a tile: made smaller evenly until it's as
     wide as the tile, moved onto it, and its top and bottom cut off to the tile's height. */
  const REEL_GROW_MS = 400;
  const TILE_CORNER = 16;
  function reelSittingOnTile(tileBox) {
    const screenWidth = (reelPlayer && reelPlayer.offsetWidth) || innerWidth;
    const screenHeight = (reelPlayer && reelPlayer.offsetHeight) || innerHeight;
    const scale = tileBox.width / screenWidth;
    const moveX = (tileBox.left + tileBox.width / 2) - screenWidth / 2;
    const moveY = (tileBox.top + tileBox.height / 2) - screenHeight / 2;
    // (in the player's own size, before it's made smaller)
    const shownHeight = tileBox.height / scale;
    const cutTopAndBottom = Math.max(0, (screenHeight - shownHeight) / 2);
    const corner = TILE_CORNER / scale;
    return {
      transform: 'translate(' + moveX + 'px, ' + moveY + 'px) scale(' + scale + ')',
      clipPath: 'inset(' + cutTopAndBottom + 'px 0px ' + cutTopAndBottom + 'px 0px round ' + corner + 'px)',
    };
  }

  // full screen, starting at the pin you tapped; swipe (or scroll) up for the next one
  function openReelPlayer(city, viewer, pins, startIndex, fromTile) {
    if (!reelPlayer) {
      makeReelPlayer();
    }
    // the tiles behind it stop playing, and let go of their videos until the player closes
    for (const tile of page.querySelectorAll('.cp-reel-tile')) {
      unloadMedia(tile);
    }
    likesChanged = false;
    reelTopPinCount = pins.length;
    reelFromTile = fromTile;
    reelPlayer.style.transform = '';
    reelPlayer.style.borderRadius = '0px';
    reelPlayer.style.clipPath = '';
    const feed = reelPlayer.querySelector('.cp-reel-feed');
    feed.innerHTML = '';
    for (const pin of pins) {
      feed.appendChild(makeFullReel(city, viewer, pin));
    }
    // it fills the whole screen
    reelPlayer.style.left = '0px';
    reelPlayer.style.top = '0px';
    reelPlayer.style.width = '100vw';
    reelPlayer.style.height = '100lvh';  // the tallest the screen gets, so nothing shows above or below
    reelPlayer.hidden = false;
    feed.scrollTop = startIndex * feed.clientHeight;

    // the video on screen plays (with sound, since you tapped to watch it); the others wait
    if (reelWatcher) {
      reelWatcher.disconnect();
    }
    reelWatcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const video = entry.target.querySelector('video');
        if (!video) {
          continue; // a picture
        }
        if (entry.isIntersecting) {
          loadMedia(entry.target);
          video.currentTime = 0;
          video.muted = reelSoundOff;
          showReelSound(entry.target, reelSoundOff);
          video.play().catch(() => {
            // some browsers only allow playing without sound
            video.muted = true;
            showReelSound(entry.target, true);
            video.play().catch(() => {});
          });
        } else {
          video.pause();
        }
      }
    }, { root: feed, threshold: 0.6 });
    watchReelMedia(feed);
    for (const fullReel of feed.querySelectorAll('.cp-full-reel')) {
      reelWatcher.observe(fullReel);
      reelMediaWatcher.observe(fullReel);
    }
    keepExploringAfter(city, viewer, pins, feed);

    // it grows out of the tile you tapped until it fills the screen, keeping its shape
    // (like Instagram: the picture grows, nothing is stretched)
    const onTile = reelSittingOnTile(fromTile.getBoundingClientRect());
    reelPlayer.style.transformOrigin = 'center center';
    reelPlayer.animate(
      [onTile, { transform: 'none', clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
      { duration: REEL_GROW_MS, easing: 'cubic-bezier(.2, .9, .25, 1)' }
    );
    reelPlayer.focus({ preventScroll: true });
  }

  /* ---------- keep exploring ----------
     When you reach the end of the top pins, the player doesn't stop: more pins keep coming, first
     the rest of this city's, then other cities' pins, and around again. A few more are added each
     time you get near the end. */
  const MORE_REELS_AT_A_TIME = 6;
  let moreReelsWatcher = null;   // notices when you're near the end of the feed

  // every pin to explore after the top ones: the rest of this city's, then everyone else's
  function pinsToExplore(city, alreadyShown) {
    const shownIds = new Set(alreadyShown.map(pin => pin.id));
    const thisCity = cityPins(city)
      .filter(pin => !shownIds.has(pin.id))
      .map(pin => ({ pin, cityName: city.name }));
    const otherCities = [];
    for (const cityName of Object.keys(SAMPLE_PINS)) {
      if (cityName === city.name) {
        continue;
      }
      for (const pin of cityPins({ name: cityName })) {
        otherCities.push({ pin, cityName });
      }
    }
    // other cities' pins mixed together, so it isn't one city after another
    otherCities.sort(() => Math.random() - 0.5);
    return [...thisCity, ...otherCities];
  }

  function keepExploringAfter(city, viewer, topPins, feed) {
    if (moreReelsWatcher) {
      moreReelsWatcher.disconnect();
    }
    const upNext = pinsToExplore(city, topPins);
    if (upNext.length === 0) {
      return;
    }
    let nextIndex = 0;
    let saidKeepExploring = false;

    const addMore = () => {
      if (!saidKeepExploring) {
        saidKeepExploring = true;
        const divider = document.createElement('div');
        divider.className = 'cp-keep-exploring';
        divider.innerHTML = '<b>Keep exploring</b><small>More pins from around Virginia and Florida</small>';
        feed.appendChild(divider);
      }
      for (let count = 0; count < MORE_REELS_AT_A_TIME; count++) {
        const { pin, cityName } = upNext[nextIndex % upNext.length];
        nextIndex += 1;
        const fullReel = makeFullReel({ name: cityName }, viewer, pin);
        feed.appendChild(fullReel);
        reelWatcher.observe(fullReel);
        reelMediaWatcher.observe(fullReel);
      }
      // watch the newest last reel: getting near it adds more
      moreReelsWatcher.disconnect();
      moreReelsWatcher.observe(feed.lastElementChild);
    };

    moreReelsWatcher = new IntersectionObserver(entries => {
      const nearTheEnd = entries.some(entry => entry.isIntersecting);
      if (nearTheEnd) {
        addMore();
      }
    }, { root: feed, rootMargin: '0px 0px 100% 0px' });
    moreReelsWatcher.observe(feed.lastElementChild);
  }

  // intoTile: shrink back down into its tile on the city page (after a swipe back from the edge)
  function closeReelPlayer(atOnce, intoTile) {
    if (!reelPlayer || reelPlayer.hidden) {
      return;
    }
    if (reelWatcher) {
      reelWatcher.disconnect();
      reelWatcher = null;
    }
    if (moreReelsWatcher) {
      moreReelsWatcher.disconnect();
      moreReelsWatcher = null;
    }
    if (reelMediaWatcher) {
      reelMediaWatcher.disconnect();
      reelMediaWatcher = null;
    }
    const finish = () => {
      for (const fullReel of reelPlayer.querySelectorAll('.cp-full-reel')) {
        unloadMedia(fullReel);
      }
      reelPlayer.hidden = true;
      reelPlayer.querySelector('.cp-reel-feed').innerHTML = '';
      if (!page || page.hidden || !pageCity) {
        return;
      }
      // likes changed: a pin may have moved up (or onto) the top 10
      if (likesChanged) {
        const viewer = whoIsLooking(CITY_PAGES[pageCity.name]);
        drawTopPins(pageCity, viewer);
        likesChanged = false;
        return;
      }
      // the tiles on the page get their videos back, and the ones on screen play again
      for (const tile of page.querySelectorAll('.cp-reel-tile')) {
        loadMedia(tile);
        const video = tile.querySelector('video');
        if (video && tileIsShowing(tile)) {
          video.play().catch(() => {});
        }
      }
    };
    if (atOnce) {
      finish();
      return;
    }
    const tile = intoTile ? tileForReelOnScreen() : null;
    if (tile) {
      // from where your finger left it, back down into the tile, keeping its shape
      const onTile = reelSittingOnTile(tile.getBoundingClientRect());
      const fromNow = reelPlayer.style.transform || 'translate(0px, 0px) scale(1)';
      const clipNow = reelPlayer.style.clipPath || 'inset(0px 0px 0px 0px round 0px)';
      reelPlayer.style.transformOrigin = 'center center';
      reelPlayer.style.willChange = 'transform, clip-path';
      const shrinking = reelPlayer.animate(
        [
          { transform: fromNow, clipPath: clipNow, opacity: 1 },
          { transform: onTile.transform, clipPath: onTile.clipPath, opacity: 1, offset: 0.92 },
          { transform: onTile.transform, clipPath: onTile.clipPath, opacity: 0 }
        ],
        { duration: 380, easing: 'cubic-bezier(.25, .8, .25, 1)', fill: 'forwards' }
      );
      shrinking.onfinish = () => {
        reelPlayer.style.transform = '';
        reelPlayer.style.clipPath = '';
        reelPlayer.style.willChange = '';
        finish();
        shrinking.cancel();
      };
      return;
    }
    reelPlayer.style.transform = '';
    reelPlayer.style.clipPath = '';
    const fading = reelPlayer.animate(
      [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }],
      { duration: 220, easing: SHRINK_EASING }
    );
    fading.onfinish = finish;
  }

  // a video's sound fades out (or back in) over a moment instead of cutting off
  // (phones that don't let pages change the volume just switch it)
  const REEL_SOUND_FADE_MS = 260;
  function fadeReelSound(video, turnOff) {
    const startedAt = performance.now();
    if (!turnOff) {
      video.volume = 0;
      video.muted = false;
      video.play().catch(() => {});
    }
    function step() {
      const share = Math.min(1, (performance.now() - startedAt) / REEL_SOUND_FADE_MS);
      video.volume = turnOff ? 1 - share : share;
      if (share < 1) {
        requestAnimationFrame(step);
        return;
      }
      if (turnOff) {
        video.muted = true;
        video.volume = 1;
      }
    }
    requestAnimationFrame(step);
  }

  // one pin, full screen: the video or picture, who posted it and where, and a like button
  /* ---------- only the reels near the screen hold their picture or video ----------
     A phone closes the app when it runs out of memory. Every video that has played keeps its
     decoder and frames, and every picture keeps its decoded pixels, for as long as it has a src.
     The feed never ends ("keep exploring"), so a reel more than a screen away lets go of its
     media, and gets it back when you scroll near it again. */
  let reelMediaWatcher = null;

  // give a reel (or a tile) its picture or video
  function loadMedia(holder) {
    const media = holder.querySelector('[data-media]');
    if (!media || media.getAttribute('src')) {
      return;
    }
    media.setAttribute('src', media.dataset.media);
  }

  // let go of it: the video stops and its decoder is freed, the picture's pixels are freed
  function unloadMedia(holder) {
    const media = holder.querySelector('[data-media]');
    if (!media || !media.getAttribute('src')) {
      return;
    }
    if (media.tagName === 'VIDEO') {
      media.pause();
      media.removeAttribute('src');
      media.load(); // (this is what actually frees the video's memory)
      return;
    }
    media.removeAttribute('src');
  }

  /* ---------- only the reels near the one you're on are kept built ----------
     The reels never end ("keep exploring"), and every reel has a video player, its words and its
     buttons, which the phone keeps a layer in memory for. Scrolling through lots of them piled
     those up until the phone closed the app. Now a reel more than REELS_KEPT_BUILT screens away
     has its insides taken out (kept aside, with their buttons still working) and they're put back
     when you come near it again. Its place in the feed keeps its height, so nothing jumps. */
  const REELS_KEPT_BUILT = 3; // screens kept built above and below the one you're on

  function keepOnlyNearbyReelsBuilt(feed) {
    const screenHeight = Math.max(1, feed.clientHeight);
    for (const reel of feed.querySelectorAll('.cp-full-reel')) {
      const screensAway = Math.abs(reel.offsetTop - feed.scrollTop) / screenHeight;
      const isNear = screensAway <= REELS_KEPT_BUILT;
      if (!isNear && !reel.keptAside) {
        unloadMedia(reel);
        const keptAside = document.createDocumentFragment();
        while (reel.firstChild) {
          keptAside.appendChild(reel.firstChild);
        }
        reel.keptAside = keptAside;
      }
      if (isNear && reel.keptAside) {
        reel.appendChild(reel.keptAside);
        reel.keptAside = null;
      }
    }
  }

  function watchReelMedia(feed) {
    if (reelMediaWatcher) {
      reelMediaWatcher.disconnect();
    }
    reelMediaWatcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          loadMedia(entry.target);
        } else {
          unloadMedia(entry.target);
        }
      }
    }, { root: feed, rootMargin: '100% 0px' }); // the reel on screen, and one screen above and below
  }

  function makeFullReel(city, viewer, pin) {
    const credit = creditFor(pin.src);
    const fullReel = document.createElement('article');
    fullReel.className = 'cp-full-reel' + (pin.media === 'photo' ? ' is-photo' : '');
    // the picture or video only loads when the reel comes near the screen (see watchReelMedia)
    const media = pin.media === 'video'
      ? `<video data-media="${pin.src}" loop playsinline preload="metadata"></video>`
      : `<img data-media="${pin.src}" alt="${escapeHtml(pin.place)}">`;
    const creditWord = pin.media === 'video' ? 'Video' : 'Photo';
    fullReel.innerHTML =
      media +
      '<div class="cp-full-reel-shade"></div>' +
      '<div class="cp-full-reel-info">' +
        '<div class="cp-full-reel-who">' +
          avatarHtml(pin.name) +
          `<span><b>${escapeHtml(pin.name)}</b> ${LOCAL_TAG}<small>${escapeHtml(pin.neighborhood)} · ${howLongAgo(pin.postedAt)}</small></span>` +
        '</div>' +
        `<p>${escapeHtml(pin.caption)}</p>` +
        `<span class="cp-full-reel-place">📍 ${escapeHtml(pin.place)}</span>` +
        (credit
          ? `<a class="cp-full-reel-credit" href="${credit.link}" target="_blank" rel="noopener">${creditWord}: ${escapeHtml(credit.credit)} · ${escapeHtml(credit.license)}</a>`
          : '') +
      '</div>' +
      `<button type="button" class="cp-full-reel-like${pin.youLikedIt ? ' on' : ''}" aria-pressed="${pin.youLikedIt}">` +
        `${HEART_ICON}<span>${pin.likes.toLocaleString()}</span></button>` +
      `<button type="button" class="cp-full-reel-report" aria-label="Report this pin">${FLAG_ICON}<span>Report</span></button>` +
      (pin.media === 'video' ? reelMuteButtonHtml() : '');

    // tap a video: pause or play it
    const video = fullReel.querySelector('video');
    if (video) {
      // the mute button: the sound fades out or comes back, and stays that way for the next reels
      fullReel.querySelector('.cp-reel-mute').addEventListener('click', event => {
        event.stopPropagation();
        reelSoundOff = !reelSoundOff;
        showReelSound(fullReel, reelSoundOff);
        fadeReelSound(video, reelSoundOff);
      });
      video.addEventListener('click', () => {
        if (video.paused) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    }

    // like (locals only, like the rest of the page)
    fullReel.querySelector('.cp-full-reel-like').addEventListener('click', event => {
      if (viewer !== 'local') {
        showMessage('Only locals can like pins here.');
        return;
      }
      const likedNow = new Set(readSaved(city.name, 'likedPins', []));
      const button = event.currentTarget;
      if (likedNow.has(pin.id)) {
        likedNow.delete(pin.id);
        pin.likes -= 1;
      } else {
        likedNow.add(pin.id);
        pin.likes += 1;
      }
      writeSaved(city.name, 'likedPins', [...likedNow]);
      pin.youLikedIt = likedNow.has(pin.id);
      likesChanged = true;
      button.classList.toggle('on', pin.youLikedIt);
      button.setAttribute('aria-pressed', String(pin.youLikedIt));
      button.querySelector('span').textContent = pin.likes.toLocaleString();
    });

    // report the pin, or the person who posted it
    fullReel.querySelector('.cp-full-reel-report').addEventListener('click', () => {
      reportSomething('pin', pin.name, null);
    });
    return fullReel;
  }

  /* Report something on the page: the thing itself or the person who posted it, then why
     (the report window is app.js's, window.PinsReport). onReported runs once it's sent. */
  function reportSomething(what, who, onReported) {
    if (window.PinsReport) {
      window.PinsReport.open({ what, who, onReported });
      return;
    }
    // (app.js not there: just take the report)
    showMessage('Thanks for reporting. We’ll take a look.');
    if (onReported) {
      onReported();
    }
  }

  /* ---------- the red dots: something new you haven't looked at yet ----------
     The page remembers (in this browser) which posts and stories you've seen. A post or story
     that isn't on that list lights the red dot on its tab and heading. Once that part has been
     on screen for a moment (its tab is open on a phone, or it's scrolled into view on a computer),
     everything in it counts as seen and the dot goes away. */

  function markIdsSeen(cityName, listName, ids) {
    const seen = new Set(readSaved(cityName, listName, []));
    for (const id of ids) {
      seen.add(id);
    }
    writeSaved(cityName, listName, [...seen]);
  }

  // the ids of what's showing in a part right now
  function idsShowingIn(partName) {
    if (partName === 'board') {
      // your own posts never count as new
      return showingPosts.filter(post => !post.isMine).map(post => post.id);
    }
    if (partName === 'news') {
      return showingHeadlines.map(headline => headline.link);
    }
    return [];
  }

  function seenListFor(partName) {
    return partName === 'board' ? 'seenPosts' : 'seenNews';
  }

  // turn each part's dots on or off
  function updateDots(city) {
    if (!page || !city) {
      return;
    }
    for (const partName of ['news', 'board']) {
      const seen = new Set(readSaved(city.name, seenListFor(partName), []));
      const somethingNew = idsShowingIn(partName).some(id => !seen.has(id));
      const dots = page.querySelectorAll(
        `.cp-tabs [data-part="${partName}"] .cp-dot, .cp-part[data-part="${partName}"] .cp-dot`
      );
      for (const dot of dots) {
        dot.hidden = !somethingNew;
      }
      // something new arrived in a part that's already on screen: it gets seen in a moment
      if (somethingNew && partsInView.has(partName)) {
        startSeenTimer(partName);
      }
    }
  }

  function startSeenTimer(partName) {
    clearTimeout(seenTimers[partName]);
    seenTimers[partName] = setTimeout(() => {
      if (!pageCity || !partsInView.has(partName)) {
        return;
      }
      markIdsSeen(pageCity.name, seenListFor(partName), idsShowingIn(partName));
      updateDots(pageCity);
    }, SEEN_AFTER_MS);
  }

  // notices when the news or the board is on screen (a part hidden behind another tab isn't)
  function watchWhatYouLookAt() {
    if (partWatcher) {
      partWatcher.disconnect();
    }
    partsInView.clear();
    if (!('IntersectionObserver' in window)) {
      return;
    }
    partWatcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const partName = entry.target.dataset.part;
        if (entry.isIntersecting) {
          partsInView.add(partName);
          startSeenTimer(partName);
        } else {
          partsInView.delete(partName);
          clearTimeout(seenTimers[partName]);
        }
      }
    }, { root: page, threshold: 0.2 });
    for (const part of page.querySelectorAll('.cp-part[data-part="news"], .cp-part[data-part="board"]')) {
      partWatcher.observe(part);
    }
  }

  // while the page is open: the news checks for new stories, and the sample post may arrive
  function startPageTimers(city, viewer) {
    stopPageTimers();
    newsUpdateTimer = setInterval(() => drawNews(city), NEWS_UPDATE_MINUTES * 60 * 1000);
    const lateSample = LATE_SAMPLE_POST[city.name];
    const alreadyArrived = readSaved(city.name, 'lateArrivedAt', null);
    if (lateSample && !alreadyArrived) {
      lateArrivalTimer = setTimeout(() => {
        if (pageCity !== city) {
          return;
        }
        writeSaved(city.name, 'lateArrivedAt', Date.now());
        drawPosts(city, viewer);
      }, ARRIVES_AFTER_SECONDS * 1000);
    }
  }

  function stopPageTimers() {
    clearInterval(newsUpdateTimer);
    clearTimeout(lateArrivalTimer);
    newsUpdateTimer = null;
    lateArrivalTimer = null;
    for (const partName of Object.keys(seenTimers)) {
      clearTimeout(seenTimers[partName]);
    }
    if (partWatcher) {
      partWatcher.disconnect();
      partWatcher = null;
    }
    partsInView.clear();
  }

  /* ---------- small helpers ---------- */

  // a round picture with someone's first letter, in a color that's always the same for that name
  function avatarHtml(name) {
    const colors = ['#ff3347', '#ff7a3d', '#ffb020', '#3ddc97', '#4d9fff', '#b45cff', '#ff5c9d', '#2ec4c4'];
    let total = 0;
    for (const letter of String(name)) {
      total += letter.charCodeAt(0);
    }
    const color = colors[total % colors.length];
    const firstLetter = escapeHtml(String(name).trim().charAt(0).toUpperCase() || '?');
    return `<span class="cp-avatar" style="background:${color}" aria-hidden="true">${firstLetter}</span>`;
  }

  function escapeHtml(text) {
    const box = document.createElement('span');
    box.textContent = String(text);
    return box.innerHTML;
  }

  function howLongAgo(time) {
    const minutes = Math.round((Date.now() - time) / 60000);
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

  // a short message at the bottom of the screen (the app's own message box)
  function showMessage(text) {
    const toast = document.getElementById('toast');
    if (!toast) {
      return;
    }
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(showMessage.timer);
    showMessage.timer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  // city-news.js asks this before opening its small news window
  window.PinsCityPage = {
    hasPage: city => Boolean(CITY_PAGES[city.name]),
    open: openCityPage,
    close: closeCityPage,
    isOpen: () => Boolean(page && !page.hidden && !closing),
    cityNameForZip
  };
})();

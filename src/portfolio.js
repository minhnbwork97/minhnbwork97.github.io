/* Change this file to get your personal Portfolio */

// To change portfolio colors globally go to the  _globalColor.scss file

import emoji from "react-easy-emoji";

// Summary And Greeting Section

const greeting = {
  username: "Minh Nguyen Binh",
  title: "Welcome",
  subTitle: "Code craftsman turned general of agents.",
  resumeLink: "", // Set to empty to hide the button
  displayGreeting: true // Set false to hide this section, defaults to true
};

// Social Media Links

const socialMediaLinks = {
  github: "https://github.com/minhnbwork97",
  linkedin: "https://www.linkedin.com/in/minhnb211/",
  gmail: "minhnb.work97@gmail.com",
  // Instagram, Twitter and Kaggle are also supported in the links!
  // To customize icons and social links, tweak src/components/SocialMedia
  display: true // Set true to display this section, defaults to false
};

// The two acts of the page: everything learned by hand, then AI on top of it

const story = {
  achievements: 4, // one for each step of the forge
  school: {
    act: "Act I",
    title: "B.C. (Before Claude)",
    text: "Raw ore. Bare\u00a0hands. No\u00a0shortcuts."
  },
  // One monster for both acts: Act I is lost to it, Act II is not
  nemesis: {
    name: "Software Engineering",
    title: "The Endless Battle", // of the fight in Act I
    heart: "Complexity",
    heads: [
      "Deadlines",
      "Bugs",
      "Tech debt",
      "Legacy code",
      "Changing scope",
      "Downtime",
      "Merge conflicts"
    ]
  },
  amplifier: {
    act: "Act II",
    title: "A.D. (AI Dawn)"
  },
  awakening: {
    title: "The Awakening",
    text: "Years of hard-won craft, now wielding the power of AI.",
    // Small things it learns to cut, only in the game
    chores: ["Boilerplate", "Busywork", "Copy-paste"]
  },
  spellbook: {
    title: "Taking Command",
    agents: ["BA Agent", "Coding Agent", "Testing Agent", "Review Agent"],
    text: "With new power comes a new duty: to lead the fight."
  },
  rematch: {
    title: "The Battle Continues",
    text: "Same battle, mightier weapons.",
    won: {
      title: "The future is unwritten",
      text: "The best is yet to be built."
    }
  }
};

// Education Section

const educationInfo = {
  display: true, // Set false to hide this section, defaults to true
  schools: [
    {
      schoolName: "VNU University of Engineering and Technology",
      logo: require("./assets/images/vnu_uet_logo.webp"),
      subHeader: "Master of Software Engineering",
      duration: "November 2022 - November 2024",
      desc: "Beyond the craft: mastering the science of software.",
      skills: [
        "AI & machine learning",
        "Software architecture",
        "Automated testing",
        "Research"
      ]
    },
    {
      schoolName: "HaNoi University of Science and Technology",
      logo: require("./assets/images/hust_logo.png"),
      subHeader: "Bachelor of Information Technology",
      duration: "September 2015 - April 2019",
      desc: "Learned what computers are made of, and what all software grows from.",
      skills: ["Algorithms", "Data", "Computer architecture", "Mathematics"]
    }
  ]
};

// Work experience section

const workExperiences = {
  display: true, //Set it to true to show workExperiences Section
  experience: [
    {
      role: "Software Engineer",
      company: "Demetio",
      companylogo: require("./assets/images/demetio.jpeg"),
      date: "February 2023 – Present",
      desc: "Taking products from first idea to real customers.",
      skills: [
        "Project management",
        "Communication",
        "Working with customers",
        "Business analysis",
        "Product thinking",
        "Product design",
        "DevOps & cloud",
        "CI/CD"
      ]
    },
    {
      role: "Software Engineer",
      company: "Agilead Global",
      companylogo: require("./assets/images/agilead.png"),
      date: "September 2019 – February 2023",
      desc: "Hands on the keyboard, head in the code. Built,\u00a0shipped, fixed,\u00a0repeated.",
      skills: ["Backend", "Frontend", "API & system design", "Testing & QA"]
    }
  ]
};

/* Your Open Source Section to View Your Github Pinned Projects
To know how to get github key look at readme.md */

const openSource = {
  showGithubProfile: "false", // Set true or false to show Contact profile using Github, defaults to true
  display: false // Set false to hide this section, defaults to true
};

// Some big projects you have worked on

const bigProjects = {
  title: "Big Projects",
  subtitle: "SOME STARTUPS AND COMPANIES THAT I HELPED TO CREATE THEIR TECH",
  projects: [
    {
      image: require("./assets/images/saayaHealthLogo.webp"),
      projectName: "Saayahealth",
      projectDesc: "Lorem ipsum dolor sit amet, consectetur adipiscing elit",
      footerLink: [
        {
          name: "Visit Website",
          url: "http://saayahealth.com/"
        }
        //  you can add extra buttons here.
      ]
    },
    {
      image: require("./assets/images/nextuLogo.webp"),
      projectName: "Nextu",
      projectDesc: "Lorem ipsum dolor sit amet, consectetur adipiscing elit",
      footerLink: [
        {
          name: "Visit Website",
          url: "http://nextu.se/"
        }
      ]
    }
  ],
  display: false // Set false to hide this section, defaults to true
};

// Achievement Section
// Include certificates, talks etc

const achievementSection = {
  title: "Achievements and certifications",
  subtitle:
    "Achievements, certifications, award letters and some cool stuff that I have done!",

  achievementsCards: [
    {
      title: "AWS Certified Solutions Architect – Associate",
      subtitle:
        "Designing and deploying scalable systems on AWS, now with paperwork",
      image: require("./assets/images/aws-sa.png"),
      imageAlt: "AWS Certified Solutions Architect – Associate logo",
      footerLink: []
    }
  ],
  display: true // Set false to hide this section, defaults to true
};

// Blogs Section

const blogSection = {
  title: "Blogs",
  subtitle:
    "With Love for Developing cool stuff, I love to write and teach others what I have learnt.",
  displayMediumBlogs: "false", // Set true to display fetched medium blogs instead of hardcoded ones
  blogs: [],
  display: false // Set false to hide this section, defaults to true
};

// Talks Sections

const talkSection = {
  title: "TALKS",
  subtitle: emoji(
    "I LOVE TO SHARE MY LIMITED KNOWLEDGE AND GET A SPEAKER BADGE 😅"
  ),

  talks: [
    {
      title: "Build Actions For Google Assistant",
      subtitle: "Codelab at GDG DevFest Karachi 2019",
      slides_url: "https://bit.ly/saadpasta-slides",
      event_url: "https://www.facebook.com/events/2339906106275053/"
    }
  ],
  display: false // Set false to hide this section, defaults to true
};

// Podcast Section

const podcastSection = {
  title: emoji("Podcast 🎙️"),
  subtitle: "I LOVE TO TALK ABOUT MYSELF AND TECHNOLOGY",

  // Please Provide with Your Podcast embeded Link
  podcast: [
    "https://anchor.fm/codevcast/embed/episodes/DevStory---Saad-Pasta-from-Karachi--Pakistan-e9givv/a-a15itvo"
  ],
  display: false // Set false to hide this section, defaults to true
};

const contactInfo = {
  number: "",
  email_address: "minhnb.work97@gmail.com"
};

// Twitter Section

const twitterDetails = {
  userName: "twitter", //Replace "twitter" with your twitter username without @
  display: false // Set true to display this section, defaults to false
};

const isHireable = false; // Set false if you are not looking for a job. Also isHireable will be display as Open for opportunities: Yes/No in the GitHub footer

export {
  greeting,
  socialMediaLinks,
  story,
  educationInfo,
  workExperiences,
  openSource,
  bigProjects,
  achievementSection,
  blogSection,
  talkSection,
  podcastSection,
  contactInfo,
  twitterDetails,
  isHireable
};

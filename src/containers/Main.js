import React from "react";
import Flow from "./flow/Flow";
import Projects from "./projects/Projects";
import StartupProject from "./StartupProjects/StartupProject";
import Blogs from "./blogs/Blogs";
import Talks from "./talks/Talks";
import Podcast from "./podcast/Podcast";
import Twitter from "./twitter-embed/twitter";
import {openSource} from "../portfolio";
import {StyleProvider} from "../contexts/StyleContext";

// The dungeon is always dark; the optional extras still read this setting
const theme = {isDark: true, changeTheme: () => {}};

const Main = () => {
  return (
    <StyleProvider value={theme}>
      <main>
        <Flow />
        {/* Optional extras, all switched off in portfolio.js */}
        {openSource.display && <Projects />}
        <StartupProject />
        <Blogs />
        <Talks />
        <Twitter />
        <Podcast />
      </main>
    </StyleProvider>
  );
};

export default Main;

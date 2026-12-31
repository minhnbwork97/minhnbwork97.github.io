import React, {useEffect, useRef, useState} from "react";
import SocialMedia from "../../components/socialMedia/SocialMedia";
import {
  achievementSection,
  contactInfo,
  educationInfo,
  greeting,
  story,
  workExperiences
} from "../../portfolio";

/* One page, two acts. Act I is a dungeon: every place where the craft was
   learned by hand, oldest first. Its wall breaks, and Act II is what AI makes
   of that craft. The same page is the level of a small game: each section with
   data-room is one room, and its text (.lore) is the reward for clearing it.
   The other data-* attributes tell the 3D scene what to build, see dungeon.js. */

const [demetio, agilead] = workExperiences.experience;
const [master, bachelor] = educationInfo.schools;
const [architect] = achievementSection.achievementsCards;
const certificates = [{id: "architect", title: architect.title}];
const still = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const Torches = () => (
  <>
    <i className="torch left" data-torch="" />
    <i className="torch right" data-torch="" />
  </>
);

/* Where the monster stands. The scene moves the life bar and puts every name
   to its head or its sword, see scenes.js. */
const Lair = ({agents = []}) => (
  <div className="lair" data-lair="">
    <p className="plate">
      <i data-life="" aria-hidden="true" />
      <span>{story.nemesis.name}</span>
    </p>
    <div className="heads" aria-hidden="true">
      {story.nemesis.heads.map(name => (
        <b key={name}>{name}</b>
      ))}
      {agents.map(name => (
        <em key={name}>{name}</em>
      ))}
    </div>
  </div>
);

/* The skills of a place. `work` is what they build in 3D, see works.js;
   without it they are gems in linked sockets. */
const Skills = ({names, work, great = []}) => (
  <ul className={`gems at ${work || ""}`} data-work={work} aria-label="Skills">
    {work && <li className="stand" data-stand="" aria-hidden="true" />}
    {names.map(name => (
      <li key={name} data-skill="">
        <i data-gem={work || ""} aria-hidden="true" />
        <span className="lore">{name}</span>
      </li>
    ))}
    {/* Worth more than the others: `id` is its achievement */}
    {great.map(({id, title}) => (
      <li key={id} className="great" data-skill="">
        <i data-gem={work} data-elite={id} aria-hidden="true" />
        <span className="lore">{title}</span>
      </li>
    ))}
  </ul>
);

const Room = ({id, cleared, className = "", children}) => (
  <section
    data-room={id}
    className={`room ${className} ${cleared.includes(id) ? "clear" : ""}`}
  >
    {children}
  </section>
);

// A place, what I was there, and one sentence about it
const Place = ({id, cleared, name, giant, logo, role, date, desc, skills}) => (
  <Room id={id} cleared={cleared}>
    <h2 className={giant ? "giant" : "school"} data-forge="" data-under="">
      {name}
      <Torches />
    </h2>
    <div className="facts lore">
      <div className="who">
        <img src={logo} alt="" />
        <div>
          <p className="role">{role}</p>
          <p className="date">{date}</p>
        </div>
      </div>
      <p className="loud">{desc}</p>
    </div>
    <Skills {...skills} />
  </Room>
);

const ActTitle = ({act, title, text, className = "", children}) => (
  <header className={`act ${className}`}>
    <p className="number">{act}</p>
    <h2 className="giant" data-forge="">
      {title}
      <Torches />
    </h2>
    {text && <p className="loud">{text}</p>}
    {children}
  </header>
);

/* While reading, life drains on the way down and mana fills with every skill
   lit. While playing, they are the real thing: `meters` receives a function
   the game calls every frame. */
function Hud({lit, playing, meters, onNova, onPlay}) {
  const life = useRef(null);
  const mana = useRef(null);
  const experience = useRef(null);
  const globes = useRef(null);
  const litNow = useRef(0);
  const [deep, setDeep] = useState(false);

  useEffect(() => {
    let cancelled = false;
    meters.current = (lifeLeft, manaLeft, xp) => {
      experience.current.style.transform = `scaleX(${xp})`;
      if (!globes.current) return;
      globes.current.life(lifeLeft);
      globes.current.mana(manaLeft);
    };
    const onScroll = () => {
      if (playing) return;
      const page = document.documentElement;
      const room = page.scrollHeight - window.innerHeight;
      const progress = room > 0 ? Math.min(1, window.scrollY / room) : 0;
      experience.current.style.transform = `scaleX(${progress})`;
      setDeep(window.scrollY > window.innerHeight * 0.7);
      if (globes.current) {
        globes.current.life(1 - progress * 0.94);
        globes.current.mana(0.06 + litNow.current * 0.9);
      }
    };
    window.addEventListener("scroll", onScroll, {passive: true});
    onScroll();
    if (window.WebGL2RenderingContext && life.current.clientWidth) {
      import("./dungeon")
        .then(({createGlobe}) => {
          if (cancelled) return;
          globes.current = {
            life: createGlobe(life.current, [0.95, 0.03, 0.02], still()),
            mana: createGlobe(mana.current, [0.05, 0.16, 1.1], still())
          };
          onScroll();
        })
        .catch(error => console.error("Globes could not start", error));
    }
    return () => {
      cancelled = true;
      window.removeEventListener("scroll", onScroll);
      if (globes.current) {
        globes.current.life.dispose();
        globes.current.mana.dispose();
        globes.current = null;
      }
    };
  }, [playing, meters]);

  useEffect(() => {
    litNow.current = lit;
    if (globes.current && !playing) globes.current.mana(0.06 + lit * 0.9);
  }, [lit, playing]);

  return (
    <aside className={`hud ${playing ? "playing" : ""}`}>
      <a
        className="globe"
        href="#greeting"
        aria-label={playing ? "Life" : "Back to top"}
        onClick={e => playing && e.preventDefault()}
      >
        <canvas ref={life} />
      </a>
      <div className="middle">
        {onPlay && !playing && deep && (
          <button type="button" className="play small" onClick={onPlay}>
            Play from here
          </button>
        )}
        <div className="experience" aria-hidden="true">
          <i ref={experience} />
        </div>
      </div>
      <a
        className="globe"
        href={`mailto:${contactInfo.email_address}`}
        aria-label={playing ? "Special attack" : "Send an email"}
        onPointerDown={() => playing && onNova()}
        onClick={e => {
          if (!playing) return;
          e.preventDefault();
          // Keyboard clicks have no pointer before them
          if (e.detail === 0) onNova();
        }}
      >
        <canvas ref={mana} />
      </a>
    </aside>
  );
}

const clockTime = seconds =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(
    2,
    "0"
  )}`;

function Ending({result, onAgain, onRevive, onQuit}) {
  const first = useRef(null);
  useEffect(() => first.current.focus({preventScroll: true}), []);
  return (
    <div
      className="ending"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ending-title"
    >
      <h2 id="ending-title" className={result.won ? "won" : "lost"}>
        {result.won ? story.rematch.won.title : "You have died"}
      </h2>
      <p>
        {result.won
          ? story.rematch.won.text
          : "Software Engineering wins this round. Your progress is still here."}
      </p>
      <dl>
        <div>
          <dt>Level</dt>
          <dd>{result.level}</dd>
        </div>
        <div>
          <dt>Achievements</dt>
          <dd>
            {result.trophies}/{story.achievements}
          </dd>
        </div>
        <div>
          <dt>Skills found</dt>
          <dd>
            {result.gems}/{result.allGems}
          </dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{clockTime(result.time)}</dd>
        </div>
      </dl>
      <div className="choices">
        {result.won ? (
          <button ref={first} type="button" className="play" onClick={onAgain}>
            Play again
          </button>
        ) : (
          <button ref={first} type="button" className="play" onClick={onRevive}>
            Rise again
          </button>
        )}
        <button type="button" className="play small" onClick={onQuit}>
          Back to reading
        </button>
      </div>
    </div>
  );
}

export default function Flow() {
  const root = useRef(null);
  const canvas = useRef(null);
  const [forged, setForged] = useState(false);
  const [lit, setLit] = useState(0);
  const dungeon = useRef(null);
  const game = useRef(null);
  const layer = useRef(null);
  const front = useRef(null);
  const meters = useRef(() => {});
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState(null);
  const [cleared, setCleared] = useState([]);
  const [act, setAct] = useState(null);
  const [result, setResult] = useState(null);
  const [muted, setMuted] = useState(false);

  const quit = () => {
    game.current = null;
    if (dungeon.current) dungeon.current.leave();
    setPlaying(false);
    setResult(null);
    setAct(null);
    setStatus(null);
    setCleared([]);
  };
  const play = () => {
    if (!dungeon.current) return; // still loading
    setResult(null);
    setCleared([]);
    setPlaying(true);
    const mine = dungeon.current.play(front.current, {
      layer: layer.current,
      nemesis: story.nemesis,
      agents: story.spellbook.agents,
      chores: story.awakening.chores,
      status: setStatus,
      clear: setCleared,
      act: number =>
        setAct({number, ...(number === 1 ? story.school : story.amplifier)}),
      meters: (...levels) => meters.current(...levels),
      end: summary => game.current === mine && setResult(summary),
      quit
    });
    mine.mute(muted);
    game.current = mine;
  };
  const playAgain = () => {
    window.scrollTo({top: 0, behavior: "instant"});
    play();
  };
  const revive = () => {
    setResult(null);
    game.current.revive();
  };
  const skip = e => {
    e.currentTarget.blur(); // Space belongs to the game
    game.current.skip();
  };
  const toggleSound = e => {
    e.currentTarget.blur(); // so that Space strikes instead of pressing this
    game.current.mute(!muted);
    setMuted(!muted);
  };

  useEffect(() => {
    if (!act) return undefined;
    const timer = setTimeout(() => setAct(null), 3400);
    return () => clearTimeout(timer);
  }, [act]);

  useEffect(() => {
    // Without WebGL the page is complete as text on a dark background
    if (!window.WebGL2RenderingContext) return undefined;
    let cancelled = false;
    const pictures = [...root.current.querySelectorAll("img")];
    Promise.all([
      import("./dungeon"),
      import("./sculptor").then(({shapeOf}) => shapeOf("imp false")),
      document.fonts.load('700 60px "Grenze Gotisch"').catch(() => {}),
      document.fonts.load("400 20px Grenze").catch(() => {}),
      ...pictures.map(img => img.decode().catch(() => {}))
    ])
      .then(([{createDungeon}]) => {
        if (cancelled) return;
        dungeon.current = createDungeon({
          root: root.current,
          canvas: canvas.current,
          still: still(),
          onLit: (count, all) => setLit(count / all)
        });
        return dungeon.current.ready.then(() => cancelled || setForged(true));
      })
      .catch(error => console.error("3D dungeon could not start", error));
    return () => {
      cancelled = true;
      if (dungeon.current) dungeon.current.dispose();
      dungeon.current = null;
    };
  }, []);

  return (
    <article
      id="greeting"
      ref={root}
      className={`flow ${forged ? "forged" : ""} ${playing ? "in-game" : ""} ${
        status && status.act === 2 ? "beyond" : ""
      }`}
    >
      <canvas ref={canvas} className="dungeon" aria-hidden="true" />

      <div className="grid">
        <header className="opening">
          <h1 className="giant" data-forge="">
            {greeting.username}
          </h1>
          <i className="torch left" data-torch="" />
          <i className="torch right" data-torch="" />
          <p className="intro">{greeting.subTitle}</p>
          <SocialMedia />
          {/* Always takes its space, so nothing moves under the metal letters */}
          <button
            type="button"
            className="play"
            onClick={play}
            style={{visibility: forged && !playing ? "visible" : "hidden"}}
          >
            Begin the journey
          </button>
          <i className="spawn" data-start="" />
        </header>

        <ActTitle {...story.school} />
        <Place
          id="hust"
          cleared={cleared}
          name={bachelor.schoolName}
          logo={bachelor.logo}
          role={bachelor.subHeader}
          date={bachelor.duration}
          desc={bachelor.desc}
          skills={{names: bachelor.skills, work: "ore"}}
        />
        <Place
          id="agilead"
          cleared={cleared}
          giant
          name={agilead.company}
          logo={agilead.companylogo}
          role={agilead.role}
          date={agilead.date}
          desc={agilead.desc}
          skills={{names: agilead.skills, work: "forge"}}
        />
        <Place
          id="uet"
          cleared={cleared}
          name={master.schoolName}
          logo={master.logo}
          role={master.subHeader}
          date={master.duration}
          desc={master.desc}
          skills={{names: master.skills, work: "test"}}
        />
        <Place
          id="demetio"
          cleared={cleared}
          giant
          name={demetio.company}
          logo={demetio.companylogo}
          role={demetio.role}
          date={demetio.date}
          desc={demetio.desc}
          skills={{names: demetio.skills, work: "hall", great: certificates}}
        />

        <Room id="engineering" cleared={cleared} className="arena">
          <h2 className="giant long" data-forge="">
            {story.nemesis.title}
            <Torches />
          </h2>
          <Lair />
        </Room>
        {/* The wall breaks open above the title of the second act */}
        <ActTitle
          act={story.amplifier.act}
          title={story.amplifier.title}
          className="dawn"
        >
          <i className="rift" data-break="" aria-hidden="true" />
        </ActTitle>
        <Room id="awakening" cleared={cleared}>
          <h2 className="giant long" data-forge="" data-under="">
            {story.awakening.title}
            <Torches />
          </h2>
          <i className="shrine" data-shrine="" aria-hidden="true" />
          <p className="loud lore">{story.awakening.text}</p>
        </Room>
        <Room id="spellbook" cleared={cleared}>
          <h2 className="giant long" data-forge="" data-under="">
            {story.spellbook.title}
            <Torches />
          </h2>
          <ul className="names lore" aria-label="Agents">
            {story.spellbook.agents.map(name => (
              <li key={name}>
                <i data-sword="" aria-hidden="true" />
                {name}
              </li>
            ))}
          </ul>
          <p className="loud lore">{story.spellbook.text}</p>
        </Room>
        <Room id="rematch" cleared={cleared} className="arena">
          <h2 className="giant long" data-forge="">
            {story.rematch.title}
            <Torches />
          </h2>
          <p className="loud lore">{story.rematch.text}</p>
          <Lair agents={story.spellbook.agents} />
          <i className="spawn" data-end="" />
        </Room>
      </div>
      <canvas ref={front} className="figures" aria-hidden="true" />
      <div ref={layer} className="controls" />
      {playing && (
        <div className="game-bar">
          {status && (
            <p>
              Act {status.act === 1 ? "I" : "II"}
              <span>
                Gate {status.gate}/{status.gates}
              </span>
              <span>Level {status.level}</span>
              <span>
                {status.gems}/{status.allGems} skills
              </span>
            </p>
          )}
          {status && !(status.cleared && status.last) && (
            <button type="button" className="skip" onClick={skip}>
              {status.cleared ? "Next gate" : "Skip"}
            </button>
          )}
          <button type="button" onClick={toggleSound}>
            Sound {muted ? "off" : "on"}
          </button>
          <button type="button" onClick={quit}>
            Quit
          </button>
        </div>
      )}
      {act && !result && (
        <div className="title-card" key={act.number}>
          <p>{act.act}</p>
          <strong>{act.title}</strong>
          {act.text && <span>{act.text}</span>}
        </div>
      )}
      {result && (
        <Ending
          result={result}
          onAgain={playAgain}
          onRevive={revive}
          onQuit={quit}
        />
      )}
      <Hud
        lit={lit}
        playing={playing}
        meters={meters}
        onNova={() => game.current && game.current.nova()}
        onPlay={forged ? play : null}
      />
    </article>
  );
}

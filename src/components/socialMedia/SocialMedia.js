import React from "react";
import {socialMediaLinks} from "../../portfolio";

const networks = [
  ["github", "GitHub", "fab fa-github"],
  ["linkedin", "LinkedIn", "fab fa-linkedin-in"],
  ["gmail", "Email", "fas fa-envelope"],
  ["gitlab", "GitLab", "fab fa-gitlab"],
  ["facebook", "Facebook", "fab fa-facebook-f"],
  ["instagram", "Instagram", "fab fa-instagram"],
  ["twitter", "Twitter", "fab fa-twitter"],
  ["medium", "Medium", "fab fa-medium"],
  ["stackoverflow", "Stack Overflow", "fab fa-stack-overflow"],
  ["kaggle", "Kaggle", "fab fa-kaggle"]
];

export default function SocialMedia() {
  if (!socialMediaLinks.display) {
    return null;
  }
  return (
    <div className="social">
      {networks
        .filter(([key]) => socialMediaLinks[key])
        .map(([key, label, icon]) => (
          <a
            key={key}
            className="icon-tile"
            href={
              key === "gmail"
                ? `mailto:${socialMediaLinks.gmail}`
                : socialMediaLinks[key]
            }
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
          >
            <i className={icon} aria-hidden="true" />
          </a>
        ))}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Reveal,
  HoverLift,
  OrbitGraphic,
} from "./components/MotionEffects";

const demoExamples = {
  orders: {
    label: "Track an order",
    prompt: "Can you help me track my order?",
    response:
      "Absolutely! Once you log in, I can look up your order history and help you understand its current status.",
    icon: "📦",
  },
  products: {
    label: "Find a product",
    prompt: "I'm looking for a product.",
    response:
      "I'd be happy to help! Spotie can search your product catalogue and show you relevant product information.",
    icon: "✨",
  },
  support: {
    label: "Get support",
    prompt: "I need help with an issue.",
    response:
      "I'm here to help. Log in to start a support conversation and create a ticket when you need further assistance.",
    icon: "💬",
  },
} as const;

type DemoKey = keyof typeof demoExamples;

const features = [
  {
    number: "01",
    icon: "✨",
    title: "AI-powered conversations",
    description:
      "Get natural, helpful responses to customer questions through an intelligent support assistant.",
    tone: "lavender",
  },
  {
    number: "02",
    icon: "📦",
    title: "Order assistance",
    description:
      "Help customers access their own order information and understand order updates.",
    tone: "blue",
  },
  {
    number: "03",
    icon: "🛍️",
    title: "Product discovery",
    description:
      "Explore product information, availability, prices and inventory with ease.",
    tone: "peach",
  },
  {
    number: "04",
    icon: "🎯",
    title: "Support management",
    description:
      "Create support tickets and keep track of issues through a dedicated workspace.",
    tone: "mint",
  },
] as const;

export default function LandingPage() {
  const [activeDemo, setActiveDemo] = useState<DemoKey>("orders");
  const demo = demoExamples[activeDemo];

  return (
    <main className="spotie-landing">
      {/* Background decoration */}
      <div className="spotie-orb spotie-orb-one" aria-hidden="true" />
      <div className="spotie-orb spotie-orb-two" aria-hidden="true" />
      <div className="spotie-grid-pattern" aria-hidden="true" />

      {/* Navigation */}
      <header className="spotie-nav">
        <Link href="/" className="spotie-brand" aria-label="Spotie home">
          <span className="spotie-logo">S</span>
          <span>
            <strong>spotie</strong>
            <small>SMARTER SUPPORT</small>
          </span>
        </Link>

        <nav className="spotie-nav-links" aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#experience">Experience</a>
          <a href="#about">About Spotie</a>
        </nav>

        <Link href="/workspace" className="spotie-login">
          Login <span aria-hidden="true">↗</span>
        </Link>
      </header>

      {/* Hero */}
      <section className="spotie-hero">
        <div className="spotie-hero-copy spotie-enter">
          <div className="spotie-eyebrow">
            <span className="spotie-live-dot" />
            YOUR INTELLIGENT SUPPORT COMPANION
          </div>

          <h1>
            Customer support,
            <br />
            <span>made delightful.</span>
          </h1>

          <p className="spotie-hero-description">
            Meet Spotie — a smarter way to discover products, manage orders
            and get helpful customer support. All from one simple workspace.
          </p>

          <div className="spotie-hero-actions">
            <Link href="/workspace" className="spotie-primary-button">
              Enter Spotie <span aria-hidden="true">↗</span>
            </Link>

            <a href="#experience" className="spotie-secondary-button">
              Explore the experience <span aria-hidden="true">↓</span>
            </a>
          </div>

          <div className="spotie-hero-highlights">
            <span><b>✓</b> AI-powered assistance</span>
            <span><b>✓</b> Simple customer workspace</span>
            <span><b>✓</b> Connected support tools</span>
          </div>
        </div>

        {/* Interactive AI preview */}
        <div className="spotie-hero-visual spotie-enter-delay">
          <div className="spotie-orbit-graphic" aria-hidden="true">
            <OrbitGraphic />
          </div>

          <div className="spotie-floating-label spotie-label-top">
            <span>✦</span> Smarter conversations
          </div>

          <div className="spotie-demo-card">
            <div className="spotie-demo-header">
              <div className="spotie-demo-brand">
                <span className="spotie-demo-avatar">S</span>
                <span>
                  <strong>Spotie Assistant</strong>
                  <small><i /> Online preview</small>
                </span>
              </div>
              <span className="spotie-demo-badge">AI DEMO</span>
            </div>

            <div className="spotie-demo-content">
              <p className="spotie-chat-date">A SAMPLE CONVERSATION</p>

              <div className="spotie-bot-message">
                Hey there! 👋
                <br />
                I&apos;m Spotie. What can I help you with today?
              </div>

              <div className="spotie-user-message" key={activeDemo}>
                {demo.prompt}
              </div>

              <div
                className="spotie-bot-message spotie-answer"
                key={`${activeDemo}-answer`}
              >
                <span className="spotie-answer-icon">✦</span>
                {demo.response}
              </div>

              <div className="spotie-demo-divider" />

              <p className="spotie-choose-label">TRY A SAMPLE QUESTION</p>

              <div className="spotie-demo-options">
                {(Object.keys(demoExamples) as DemoKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveDemo(key)}
                    className={
                      activeDemo === key
                        ? "spotie-demo-option active"
                        : "spotie-demo-option"
                    }
                    aria-pressed={activeDemo === key}
                  >
                    <span>{demoExamples[key].icon}</span>
                    {demoExamples[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="spotie-demo-footer">
              <span>✦</span>
              Interactive preview · Sample responses
            </div>
          </div>

          <div className="spotie-floating-label spotie-label-bottom">
            <span>✧</span> One simple workspace
          </div>

          <div className="spotie-sparkle spotie-sparkle-one" aria-hidden="true">
            ✦
          </div>
          <div className="spotie-sparkle spotie-sparkle-two" aria-hidden="true">
            ✧
          </div>
        </div>
      </section>

      {/* Value strip */}
      <Reveal>
        <section className="spotie-value-strip" aria-label="Spotie benefits">
          <div>
            <span>✦</span>
            <strong>Discover</strong>
            <small>Explore product information</small>
          </div>
          <div>
            <span>◈</span>
            <strong>Manage</strong>
            <small>Keep track of orders</small>
          </div>
          <div>
            <span>♡</span>
            <strong>Connect</strong>
            <small>Get customer support</small>
          </div>
          <div>
            <span>✧</span>
            <strong>Simplify</strong>
            <small>One connected experience</small>
          </div>
        </section>
      </Reveal>

      {/* Features */}
      <Reveal>
        <section className="spotie-features" id="features">
          <div className="spotie-section-heading">
            <span className="spotie-section-tag">
              WHAT MAKES SPOTIE DIFFERENT
            </span>
            <h2>
              Everything you need.
              <br />
              <span>Nothing complicated.</span>
            </h2>
            <p>
              Useful support tools, brought together in one clean and
              intuitive experience.
            </p>
          </div>

          <div className="spotie-feature-grid">
            {features.map((feature) => (
              <HoverLift
                key={feature.number}
                className="spotie-feature-motion"
              >
                <article className={`spotie-feature-card ${feature.tone}`}>
                  <div className="spotie-feature-top">
                    <span className="spotie-feature-icon">{feature.icon}</span>
                    <span className="spotie-feature-number">
                      {feature.number}
                    </span>
                  </div>

                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <span className="spotie-feature-arrow" aria-hidden="true">
                    ↗
                  </span>
                </article>
              </HoverLift>
            ))}
          </div>
        </section>
      </Reveal>

      {/* Experience */}
      <Reveal>
        <section className="spotie-experience" id="experience">
          <div className="spotie-experience-copy">
            <span className="spotie-section-tag">
              A BETTER WAY TO GET HELP
            </span>
            <h2>
              Less searching.
              <br />
              <span>More solving.</span>
            </h2>
            <p>
              From exploring products to resolving customer issues, Spotie
              brings the important parts of support together.
            </p>

            <Link href="/workspace" className="spotie-dark-button">
              Explore your workspace <span>↗</span>
            </Link>
          </div>

          <div className="spotie-experience-art">
            <div className="spotie-art-circle" />
            <div className="spotie-art-card card-top">
              <span>✨</span>
              <div>
                <strong>Intelligent assistance</strong>
                <small>Helpful conversations</small>
              </div>
              <b>✓</b>
            </div>
            <div className="spotie-art-card card-middle">
              <span>📦</span>
              <div>
                <strong>Order management</strong>
                <small>Information in one place</small>
              </div>
              <b>✓</b>
            </div>
            <div className="spotie-art-card card-bottom">
              <span>💬</span>
              <div>
                <strong>Support experience</strong>
                <small>Connected customer care</small>
              </div>
              <b>✓</b>
            </div>
            <div className="spotie-art-sparkle" aria-hidden="true">✦</div>
          </div>
        </section>
      </Reveal>

      {/* Final CTA */}
      <Reveal>
        <section className="spotie-final-cta" id="about">
          <div className="spotie-cta-decoration" aria-hidden="true">✦</div>
          <span>YOUR SUPPORT EXPERIENCE STARTS HERE</span>
          <h2>
            Ready to meet
            <br />
            <em>Spotie?</em>
          </h2>
          <p>Step into a simpler, smarter customer support experience.</p>
          <Link href="/workspace" className="spotie-cta-button">
            Login to Spotie <span>↗</span>
          </Link>
          <div className="spotie-cta-small">
            Your workspace is just one click away.
          </div>
        </section>
      </Reveal>

      {/* Footer */}
      <footer className="spotie-footer">
        <Link href="/" className="spotie-brand" aria-label="Spotie home">
          <span className="spotie-logo">S</span>
          <span>
            <strong>spotie</strong>
            <small>SMARTER SUPPORT</small>
          </span>
        </Link>

        <p>Making customer support feel simpler.</p>

        <span>© {new Date().getFullYear()} Spotie</span>
      </footer>
    </main>
  );
}

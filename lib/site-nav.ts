/** Site navigation: the navbar menu and the footer link columns. */

export type NavChild = { label: string; href: string }
export type NavItem  = { label: string; href?: string; children?: NavChild[] }

export const navLinks: NavItem[] = [
  {
    label: "About",
    children: [
      { label: "Who we are", href: "/about" },
      { label: "Our Team",   href: "/team" },
      { label: "Join Us",    href: "/careers" },
    ],
  },
  { label: "Solutions",  href: "/solutions" },
  { label: "Consulting", href: "/consulting" },
  {
    label: "Our Research",
    children: [
      { label: "Research Training", href: "/our-research/research-training" },
      { label: "Research Projects", href: "/our-research/research-projects" },
    ],
  },
  { label: "Programs",  href: "/programs" },
  { label: "Workshop",  href: "/workshop" },
  { label: "Insights",  href: "/insights" },
  { label: "Contact",   href: "/contact" },
];

export const footerLinks = {
  Company: [
    { label: "About Us", href: "/about" },
    { label: "Solutions", href: "/solutions" },
    { label: "Consulting", href: "/consulting" },
    { label: "Workshops", href: "/workshop" },
    { label: "Programs", href: "/programs" },
    { label: "Insights", href: "/insights" },
    { label: "Join Us", href: "/careers" },
    { label: "Contact", href: "/contact" },
  ],
};

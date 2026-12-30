// Narrative part of the official programme document ("Training Programs", version of 02/07/2019):
// presentation sections and the course descriptions (lp-adde-2019.descriptions.json, English
// transcribed from the institute's document, French translated from it). Keyed by course code.
import { readFileSync } from "node:fs";

const DESCRIPTIONS = JSON.parse(readFileSync(new URL("./lp-adde-2019.descriptions.json", import.meta.url), "utf8"));

// Each section: a stable id, a heading, optional paragraphs, optional bullet items.
const PRESENTATION = {
  en: [
    {
      id: "admission",
      heading: "Admission Requirements",
      paragraphs: [
        "Admission is decided by a jury after review of the files of candidates holding one of the following qualifications: baccalauréat C, D, E, TI, or candidates able to prove an equivalent level of education (GCE Advanced Level with three subjects including mathematics and physics).",
      ],
    },
    {
      id: "objectives",
      heading: "Objectives",
      paragraphs: [
        "The Professional Bachelor's Degree in Computer Science: Application Developer – Information Systems Designer, Developer enables its future graduates to direct their know-how towards occupations related to the development and maintenance of companies' information systems.",
        "The aim of this program is to consolidate knowledge and know-how in general computer science. Acquire or deepen mastery of techniques in the following areas:",
      ],
      items: [
        "Identify the various sectors of the digital economy in Cameroon and in the sub-region and their growth potential",
        "Identify applications with social and/or economic potential for development",
        "Identify the players in the field and their advantages and constraints in technological / regulatory / financial terms",
        "Be able to respond to a call for proposals by drafting a concept note, logical framework, budget, timeline and monitoring-evaluation plan",
        "Be able to draft a bankable project for creating one's own income-generating activity or business, and to communicate it to the various stakeholders",
        "Be able to prototype a network or mobile application",
        "Be able to recommend the right hardware or software solutions for implementing an application or an interactive service",
        "Development of mobile applications (native, hybrid, web) and interfacing of connected objects",
        "Web development and mobility (component-based development, HTML5 CSS3 JS WebApps, mobile adaptation techniques, etc.)",
        "Management of mobile databases. Management of distributed data and services",
        "Management of the mobile infrastructure",
      ],
    },
    {
      id: "skills",
      heading: "Targeted Skills and Abilities",
      items: [
        "Ability to analyze user needs",
        "Ability to design and evaluate hardware, software and organizational solutions",
        "Know how to carry out technology watch",
        "Be able to design integrated computer applications in a mobile, distributed and Internet-connected context",
        "Be able to manage mobile network infrastructures",
        "Know how to implement and maintain these solutions in a business context",
      ],
    },
    {
      id: "conditions",
      heading: "Admission Conditions",
      items: [
        "Hold a Scientific Baccalaureate, series C, D, TI or E",
        "Hold the GCE Advanced Level with three subjects including mathematics and physics",
        "Hold a qualification recognized as equivalent to the above",
      ],
    },
    {
      id: "careers",
      heading: "Career Prospects",
      paragraphs: [
        "The career prospects potentially concern all companies (SMEs, SMIs, very small enterprises, service companies, sole proprietorships, public limited companies, limited liability companies, etc.).",
        "The graduate is essentially intended to work as a technical specialist responsible for providing services. He or she can thus perform, among others, one of the following functions or tasks:",
      ],
      items: [
        "takes part in the design and implementation of computer applications",
        "takes part in the selection, development, setting up and operation of enterprise networks",
        "is able to set up Internet / Intranet servers and develop the corresponding services, notably with regard to the \"World Wide Web\"",
        "installs and maintains computer hardware and software",
        "can be a technical-sales representative for computer hardware and networks",
      ],
    },
  ],
  fr: [
    {
      id: "admission",
      heading: "Conditions d'accès",
      paragraphs: [
        "L'admission est prononcée par un jury après étude des dossiers des candidats titulaires de l'un des diplômes suivants : baccalauréat C, D, E, TI, ou des candidats pouvant justifier d'un niveau d'études équivalent (GCE Advanced Level avec trois matières dont les mathématiques et la physique).",
      ],
    },
    {
      id: "objectives",
      heading: "Objectifs",
      paragraphs: [
        "La Licence professionnelle en informatique : Développeur d'applications – Concepteur, Développeur de systèmes d'information permet à ses futurs diplômés d'orienter leur savoir-faire vers les métiers liés au développement et à la maintenance des systèmes d'information des entreprises.",
        "Ce programme vise à consolider les connaissances et le savoir-faire en informatique générale. Acquérir ou approfondir la maîtrise des techniques dans les domaines suivants :",
      ],
      items: [
        "Identifier les différents secteurs de l'économie numérique au Cameroun et dans la sous-région ainsi que leur potentiel de croissance",
        "Identifier les applications à potentiel social et/ou économique de développement",
        "Identifier les acteurs du domaine ainsi que leurs atouts et contraintes sur les plans technologique / réglementaire / financier",
        "Savoir répondre à un appel à propositions en rédigeant une note conceptuelle, un cadre logique, un budget, un chronogramme et un plan de suivi-évaluation",
        "Savoir rédiger un projet bancable de création de sa propre activité génératrice de revenus ou entreprise, et le communiquer aux différentes parties prenantes",
        "Savoir prototyper une application réseau ou mobile",
        "Savoir préconiser les bonnes solutions matérielles ou logicielles pour la mise en œuvre d'une application ou d'un service interactif",
        "Développement d'applications mobiles (natives, hybrides, web) et interfaçage d'objets connectés",
        "Développement web et mobilité (développement par composants, WebApps HTML5 CSS3 JS, techniques d'adaptation au mobile, etc.)",
        "Gestion des bases de données mobiles. Gestion des données et services distribués",
        "Gestion de l'infrastructure mobile",
      ],
    },
    {
      id: "skills",
      heading: "Compétences et aptitudes visées",
      items: [
        "Capacité à analyser les besoins des utilisateurs",
        "Capacité à concevoir et évaluer des solutions matérielles, logicielles et organisationnelles",
        "Savoir effectuer une veille technologique",
        "Savoir concevoir des applications informatiques intégrées dans un contexte mobile, distribué et connecté à Internet",
        "Savoir gérer des infrastructures de réseaux mobiles",
        "Savoir mettre en œuvre et maintenir ces solutions dans un contexte d'entreprise",
      ],
    },
    {
      id: "conditions",
      heading: "Conditions d'admission",
      items: [
        "Être titulaire d'un baccalauréat scientifique, séries C, D, TI ou E",
        "Être titulaire du GCE Advanced Level avec trois matières dont les mathématiques et la physique",
        "Être titulaire d'un diplôme reconnu équivalent à ceux-ci",
      ],
    },
    {
      id: "careers",
      heading: "Débouchés",
      paragraphs: [
        "Les débouchés concernent potentiellement toutes les entreprises (PME, PMI, TPE, sociétés de services, entreprises individuelles, SA, SARL, etc.).",
        "Le diplômé a essentiellement vocation à travailler comme technicien spécialisé chargé de prestations de services. Il peut ainsi exercer, entre autres, l'une des fonctions ou tâches suivantes :",
      ],
      items: [
        "participe à la conception et à la réalisation d'applications informatiques",
        "participe au choix, au développement, à la mise en place et à l'exploitation des réseaux d'entreprise",
        "sait mettre en place des serveurs Internet / Intranet et développer les services correspondants, notamment en ce qui concerne le « World Wide Web »",
        "installe et assure la maintenance du matériel et des logiciels informatiques",
        "peut être technico-commercial en matériel informatique et réseaux",
      ],
    },
  ],
};

// The narrative content of a programme in one language, or null when the programme has none.
export function programmeContent(programCode, lang = "en") {
  if (programCode !== "LP-ADDE") return null;
  const l = lang === "fr" ? "fr" : "en";
  return { presentation: PRESENTATION[l], descriptions: DESCRIPTIONS[l] };
}

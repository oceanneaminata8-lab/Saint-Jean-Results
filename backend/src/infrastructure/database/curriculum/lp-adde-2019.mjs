// Official programme: Saint Jean Ingénieur — Professional Bachelor's Degree
// (Licence Professionnelle), "Training Programs", version of 02/07/2019.
// Transcribed from the Teaching Grid. Hours: CM lectures, TD tutorials,
// TP practical work, TI independent study; null = blank in the grid.
// Followed by the cohorts admitted in 2024–2025 and 2025–2026.

export const PROGRAM = {
  _id: "prog-lp-adde",
  code: "LP-ADDE",
  name: "Application Designer-Developer for the Digital Economy",
  degree: "Bachelor's Degree (L3) – Licence",
  track: "Professional",
  field: "Science and Technology",
  major: "Computer Engineering",
  specialization: "Computer Systems and Networks",
  option: "Application Designer-Developer for the Digital Economy",
  version: "02/07/2019",
  supervision: "Under the academic supervision of the University of Yaoundé I",
  scientificResponsibility: "National Advanced School of Engineering of Yaoundé (École Nationale Supérieure Polytechnique de Yaoundé)",
  durationYears: 3,
  intakes: ["2024–2025", "2025–2026"],
  // Made available to students by the administration (Academic setup → Publish).
  status: "DRAFT",
  publishedAt: null,
  publishedBy: null,
};

const h = (cm, td, tp, ti, total) => ({ cm, td, tp, ti, total });
const c = (code, title, coefficient, hours, keywords = []) => ({ code, title, coefficient, hours, keywords });
const tu = (code, title, credits, semester, courses) => ({ code, title, credits, curriculumSemester: semester, level: Math.ceil(semester / 2), courses });

export const TEACHING_UNITS = [
  // ---------------- Year 1 – Semester 1 (30 credits, 900 h)
  tu("LP111", "Information Systems and Architecture", 8, 1, [
    c("INP1011", "Introduction to Information Systems", 4, h(30, 30, null, 60, 120), ["IS", "role of IS", "Organization", "flows", "Security", "control", "decision-making", "Ethics"]),
    c("INP1021", "Computer Architecture", 4, h(45, 15, null, 60, 120), ["Coding", "Microprocessor", "ALU", "ROM", "RAM", "Registers", "Memory", "Architecture", "Assembly"]),
  ]),
  tu("LP112", "Digital Economy, Algorithmics and Web Programming 1", 10, 1, [
    c("INP1031", "Web Programming I", 4, h(15, 15, 30, 60, 120), ["Web", "HTML", "CSS", "JavaScript", "CMS"]),
    c("ECP1011", "Challenges of the Digital Economy", 2, h(15, 15, null, 30, 60), ["economy", "transition from analog to digital", "strengths of digital compared with analog", "challenges"]),
    c("INP1041", "Introduction to Algorithms", 4, h(20, 30, 10, 60, 120), ["Algorithmics", "Algorithm", "Instruction", "structure", "type", "abstract type"]),
  ]),
  tu("LP113", "Applied Mathematics for Computer Science", 8, 1, [
    c("MAP1011", "Mathematics for Computer Science", 4, h(45, 30, null, 75, 150), ["sequence", "Taylor", "antiderivative", "limits", "vector space"]),
    c("MAP1021", "Discrete Mathematics I", 4, h(30, 30, null, 60, 120), ["Logic", "Proof"]),
  ]),
  tu("LP114", "Bilingual Communication and Human Reflection", 4, 1, [
    c("LAP1011", "English Refresher Course – A2", 2, h(null, 30, null, 30, 60), ["Reading", "communicating fluently", "writing"]),
    c("HUP1011", "Human Reflection 1", 2, h(15, null, null, 15, 30), ["human thought", "philosophical reflection", "conscience"]),
  ]),

  // ---------------- Year 1 – Semester 2 (30 credits, 900 h)
  tu("LP121", "Java 1 and C Programming", 10, 2, [
    c("INP1052", "Introduction to Object-Oriented Programming I", 5, h(15, 15, 30, 90, 180), ["OOP", "class", "objects", "Inheritance", "polymorphism", "primitive types"]),
    c("INP1062", "Introduction to Programming", 5, h(30, 15, 15, 75, 150), ["Compiler", "operators", "loops", "functions", "files", "pointers"]),
  ]),
  tu("LP122", "Structured Analysis and Algorithmics", 9, 2, [
    c("INP1072", "Introduction to Merise Analysis", 4, h(30, 30, null, 60, 120), ["IS", "IS architecture", "Merise", "UML"]),
    c("INP1082", "Algorithmics and Data Structures I", 5, h(15, 15, 30, 60, 120), ["Search", "Sorts", "stacks", "queues", "linked lists", "trees", "graphs"]),
  ]),
  tu("LP123", "Mathematics and Logic", 6, 2, [
    c("MAP1032", "Discrete Mathematics II", 4, h(30, 30, null, 60, 120), ["recurrence", "generating series", "graph"]),
    c("INP1092", "Logic for Computer Science", 2, h(15, 15, null, 30, 60), ["Combinational logic", "Elementary logic gates", "Sequential logic", "De Morgan's theorem"]),
  ]),
  tu("LP124", "Communication and Human Reflection 2", 5, 2, [
    c("COP1012", "Oral, Written and Audiovisual Communication", 2, h(15, 15, null, 30, 60)),
    c("LAP1022", "Practical English – Level B1", 2, h(null, 30, null, 30, 60), ["Reading", "communicating fluently", "writing"]),
    c("HUP1022", "Human Reflection 2", 1, h(15, null, null, 15, 30), ["human thought", "philosophical reflection", "conscience"]),
  ]),

  // ---------------- Year 2 – Semester 3 (30 credits, 900 h)
  tu("LP211", "Complexity and UML Modeling", 7, 3, [
    c("INP2103", "Algorithmics and Complexity", 3, h(30, 15, 15, 60, 120), ["Complexity", "abstract type", "Sorts"]),
    c("INP2113", "Information Systems Modeling (UML)", 4, h(30, 15, 15, 60, 120), ["UML", "Class diagram", "use case diagram", "state transition", "sequence and state diagram"]),
  ]),
  tu("LP212", "Algebra, OOP and Databases", 11, 3, [
    c("MAP2043", "Linear Algebra I", 3, h(30, 15, 15, 60, 120), ["Matrix", "linear system", "vector space"]),
    c("INP2123", "Object-Oriented Programming II", 4, h(15, 15, 30, 60, 120)),
    c("INP2133", "Introduction to Databases", 4, h(15, 15, 30, 60, 120), ["DBMS", "CDM", "Relational algebra", "SQL"]),
  ]),
  tu("LP213", "Networks and Operating Systems", 6, 3, [
    c("REP2013", "Introduction to Computer Networks", 3, h(30, 20, 10, 60, 120), ["LAN, MAN and WAN networks", "Topology", "OSI", "ISO", "TCP/IP"]),
    c("INP2143", "Operating Systems", 3, h(30, 15, null, 45, 90), ["linux", "Unix", "resource management", "process management", "raid", "security", "processor"]),
  ]),
  tu("LP214", "Internship, Communication and Ethics", 6, 3, [
    c("LAP2033", "Practical English – Level B1/B2", 2, h(null, 15, 15, 30, 60), ["Expression", "argumentation", "communication", "grammar"]),
    c("HUP2033", "Ethics and Development", 1, h(15, null, null, 15, 30), ["ethics", "sustainable development", "good", "evil", "common good"]),
    c("STP2033", "Company Discovery Internship", 3, h(null, null, null, null, null)),
  ]),

  // ---------------- Year 2 – Semester 4 (30 credits, 840 h)
  tu("LP221", "Algebra, C++ Language and Web Programming 2", 11, 4, [
    c("MAP2054", "Algebra II", 3, h(20, 10, null, 30, 60), ["groups", "subgroups", "sets", "Rings", "Fields"]),
    c("INP2154", "C++ Language and OOP", 4, h(15, 15, 30, 60, 120)),
    c("INP2164", "Web Programming II", 4, h(15, 15, 30, 60, 120), ["client-side web", "server-side web", "javascript", "XML", "php", "mysql"]),
  ]),
  tu("LP222", "Business Culture", 8, 4, [
    c("ECP2024", "The Company and Management: Accounting and Financial Environment", 4, h(30, 15, 15, 60, 120)),
    c("ECP2034", "Digital Economy", 4, h(15, 15, 15, 45, 90)),
  ]),
  tu("LP223", "Computer Security and Team Project", 8, 4, [
    c("INP2174", "Introduction to Computer Security", 4, h(25, 15, 20, 60, 120), ["Security", "Virus", "Network worms", "Trojan horses", "Logic bombs", "Firewall", "proxy", "IDS", "SSL", "SSH", "Secure http protocols", "Certificates and electronic signature", "IP address spoofing", "Denial-of-service attacks"]),
    c("INP2184", "Tutored Projects", 4, h(null, null, 45, 45, 90), ["empowerment", "initiative", "teamwork", "specifications", "deadline management"]),
  ]),
  tu("LP224", "Ethics and Communication", 3, 4, [
    c("LAP2034", "Practical English – Level B2", 2, h(null, 30, null, 30, 60), ["Writing", "Listening", "Reading", "Speaking"]),
    c("HUP2044", "Ethics and Philosophy", 1, h(20, 10, null, 30, 60), ["Ethics", "philosophy", "human formation"]),
  ]),

  // ---------------- Year 3 – Semester 5 (30 credits, 900 h)
  tu("LP311", "Database Administration and .NET Technology", 7, 5, [
    c("INP3195", "Database Programming and Administration (Oracle or SQL Server)", 3, h(10, 10, 25, 45, 90), ["Relational model", "SQL", "PL/SQL", "Conceptual model"]),
    c("INP3256", ".NET Technology", 4, h(15, 15, 30, 60, 120), [".NET platform", "C#", "ADO.NET", "SQL Server"]),
  ]),
  tu("LP312", "Software Engineering and Big Data", 6, 5, [
    c("INP3205", "Software Engineering", 3, h(30, 20, 10, 60, 120), ["Life cycle", "Quality", "Ergonomics", "Petri net", "black box", "white box", "regression testing", "workload estimation", "Gantt planning", "PERT"]),
    c("INP3215", "Introduction to Big Data", 3, h(15, 15, 15, 45, 90)),
  ]),
  tu("LP313", "Design, Development and Security", 7, 5, [
    c("INP3225", "Advanced Network and System Security", 3, h(20, 15, 25, 60, 120), ["Security", "Cryptography", "vulnerabilities", "network", "application"]),
    c("INP3286", "Design and Development of Mobile Applications", 4, h(15, 15, 30, 60, 120), ["Object programming", "Packages", "Interfaces", "Java-API", "Android", "Mobile Devices", "Interactions"]),
  ]),
  tu("LP314", "Management Tools", 5, 5, [
    c("MAP3065", "Operations Research and Decision Support", 3, h(20, 15, 10, 45, 90), ["Algorithm", "Simplex", "Dual program", "Solver"]),
    c("COP3025", "Fundamentals of Communication", 2, h(10, 20, null, 30, 60), ["Verbal communication", "Non-verbal communication", "communication strategy"]),
  ]),
  tu("LP315", "Communication and Internship", 5, 5, [
    c("LAP3045", "Practical English", 2, h(15, 15, null, 30, 60)),
    c("HUP3055", "Wisdom and Science 1", 1, h(null, 15, null, 15, 30)),
    c("STP2025", "Technical Internship", 2, h(null, null, null, 120, null)),
  ]),

  // ---------------- Year 3 – Semester 6 (30 credits, 900 h)
  tu("LP321", "Java EE and .NET Technology", 8, 6, [
    c("INP3246", "JEE (Advanced Object-Oriented Programming)", 4, h(15, 15, 30, 60, 120), ["J2EE", "web server", "Eclipse", "MVC", "Security"]),
    c("INP3235", "IT Project Management", 4, h(15, 15, 30, 60, 120), ["Planning", "Budgeting", "Costing", "Scope restriction", "Tools", "Methods", "Scheduling"]),
  ]),
  tu("LP322", "ERP and Project", 7, 6, [
    c("INP3266", "Enterprise Resource Planning (ERP)", 4, h(15, 15, 30, 60, 120), ["Enterprise Information System", "Planning", "redundancy", "OpenERP SAP/ERP or Microsoft Dynamics"]),
    c("INP3276", "Tutored Project", 3, h(10, 15, 20, 45, 90), ["Empowerment", "teamwork", "meeting deadlines"]),
  ]),
  tu("LP323", "Entrepreneurship and Marketing", 4, 6, [
    c("ECP3045", "Business Creation Workshops", 2, h(10, 20, null, 30, 60), ["Finance", "Balance sheet", "corporate taxation", "Cash-flow statement"]),
    c("ECP3055", "IT Marketing", 2, h(10, 10, 10, 30, 60), ["Finance", "Balance sheet", "Cash-flow statement"]),
  ]),
  tu("LP324", "Internship and Ethics", 11, 6, [
    c("STP3036", "Professional Internship", 10, h(null, null, 150, 150, 300)),
    c("HUP3066", "Wisdom and Science 2", 1, h(null, 15, null, 15, 30)),
  ]),
];

// Semester totals printed in the grid (credits, CM, TD, TP, TI, total hours).
export const GRID_TOTALS = {
  1: { credits: 30, cm: 215, td: 195, tp: 40, ti: 450, total: 900 },
  2: { credits: 30, cm: 165, td: 165, tp: 75, ti: 450, total: 900 },
  3: { credits: 30, cm: 195, td: 125, tp: 130, ti: 450, total: 900 },
  4: { credits: 30, cm: 140, td: 125, tp: 155, ti: 420, total: 840 },
  5: { credits: 30, cm: 150, td: 155, tp: 145, ti: 570, total: 900 },
  6: { credits: 30, cm: 75, td: 105, tp: 270, ti: 450, total: 900 },
};

// French wording of the programme, from the French teaching grid ("Grille des enseignements",
// version du 02/07/2019). Keyed like PROGRAM, and by TU / course code.
export const PROGRAM_FR = {
  name: "Concepteur-Développeur d'Applications pour l'Économie Numérique",
  degree: "Licence (L3) – Licence professionnelle",
  track: "Professionnelle",
  field: "Sciences et Technologies",
  major: "Génie Informatique",
  specialization: "Systèmes Informatiques et Réseaux",
  option: "Concepteur-Développeur d'Applications pour l'Économie Numérique",
  supervision: "Sous la tutelle académique de l'Université de Yaoundé I",
  scientificResponsibility: "École Nationale Supérieure Polytechnique de Yaoundé",
};

export const TITLES_FR = {
  LP111: "Systèmes d'information et Architecture",
  LP112: "Économie numérique, Algorithmique et Programmation Web 1",
  LP113: "Mathématiques appliquées pour l'informatique",
  LP114: "Communication bilingue et Réflexion humaine",
  LP121: "Java 1 et Programmation en C",
  LP122: "Analyse et Algorithmique structurée",
  LP123: "Mathématiques et Logique",
  LP124: "Communication et Réflexion humaine 2",
  LP211: "Complexité et Modélisation UML",
  LP212: "Algèbre, POO et Bases de données",
  LP213: "Réseaux et Systèmes d'exploitation",
  LP214: "Stage, Communication et Éthique",
  LP221: "Algèbre, Langage C++ et Programmation Web 2",
  LP222: "Culture de l'entreprise",
  LP223: "Sécurité informatique et Projet d'équipe",
  LP224: "Éthique et Communication",
  LP311: "Administration de bases de données et Technologie .NET",
  LP312: "Ingénierie du logiciel et Big Data",
  LP313: "Conception, Développement et Sécurité",
  LP314: "Outils de management",
  LP315: "Communication et Stage",
  LP321: "Java EE et Technologie .NET",
  LP322: "ERP et Projet",
  LP323: "Entrepreneuriat et Marketing",
  LP324: "Stage et Éthique",
  INP1011: "Introduction aux systèmes d'information",
  INP1021: "Architecture des ordinateurs",
  INP1031: "Programmation Web I",
  ECP1011: "Enjeux de l'économie numérique",
  INP1041: "Introduction aux algorithmes",
  MAP1011: "Mathématiques pour l'informatique",
  MAP1021: "Mathématiques discrètes I",
  LAP1011: "Anglais – Remise à niveau A2",
  HUP1011: "Réflexion humaine 1",
  INP1052: "Initiation à la programmation orientée objet I",
  INP1062: "Initiation à la programmation",
  INP1072: "Introduction à l'analyse Merise",
  INP1082: "Algorithmique et Structures de données I",
  MAP1032: "Mathématiques discrètes II",
  INP1092: "Logique pour l'informatique",
  COP1012: "Communication orale, écrite et audiovisuelle",
  LAP1022: "Anglais – Niveau pratique B1",
  HUP1022: "Réflexion humaine 2",
  INP2103: "Algorithmique et Complexité",
  INP2113: "Modélisation des systèmes d'information (UML)",
  MAP2043: "Algèbre linéaire I",
  INP2123: "Programmation orientée objet II",
  INP2133: "Introduction aux bases de données",
  REP2013: "Introduction aux réseaux informatiques",
  INP2143: "Systèmes d'exploitation",
  LAP2033: "Anglais – Niveau pratique B1/B2",
  HUP2033: "Éthique et Développement",
  STP2033: "Stage de découverte de l'entreprise",
  MAP2054: "Algèbre II",
  INP2154: "Langage C++ et POO",
  INP2164: "Programmation Web II",
  ECP2024: "L'entreprise et la gestion : environnement comptable et financier",
  ECP2034: "Économie numérique",
  INP2174: "Introduction à la sécurité informatique",
  INP2184: "Projets tutorés",
  LAP2034: "Anglais – Niveau pratique B2",
  HUP2044: "Éthique et Philosophie",
  INP3195: "Programmation et administration des bases de données (Oracle ou SQL Server)",
  INP3256: "Technologie .NET",
  INP3205: "Ingénierie du génie logiciel",
  INP3215: "Introduction au Big Data",
  INP3225: "Sécurité avancée des réseaux et systèmes",
  INP3286: "Conception et développement d'applications pour mobiles",
  MAP3065: "Recherche opérationnelle et aide à la décision",
  COP3025: "Fondamentaux de la communication",
  LAP3045: "Anglais pratique",
  HUP3055: "Sagesse et science 1",
  STP2025: "Stage technique",
  INP3246: "JEE (Programmation par objets avancée)",
  INP3235: "Gestion des projets informatiques",
  INP3266: "Progiciel de gestion intégré (ERP)",
  INP3276: "Projet tutoré",
  ECP3045: "Ateliers de création d'entreprise",
  ECP3055: "Marketing informatique",
  STP3036: "Stage professionnel",
  HUP3066: "Sagesse et science 2",
};

// Localisation (English default, French on request). Error and success messages are written in
// English at their source; the French text is looked up by the exact English message, so a new
// message needs one entry in FR (tests/i18n.test.mjs fails otherwise).

export const LANGS = ["en", "fr"];

// The language a request prefers (Accept-Language); English when the header is missing or neither.
export const requestLang = (req) => (req?.acceptsLanguages?.("en", "fr") === "fr" ? "fr" : "en");

// Text that exists in both languages is written { en, fr }; plain strings are used as they are.
export const pick = (text, lang) => (text && typeof text === "object" ? (text[lang] ?? text.en) : text);

// Language of an account: its own choice, else the section's (students), else the fallback.
// Language of a generated document: ?lang= when given, else the signed-in user's language, else Accept-Language.
export const documentLang = (req) => (LANGS.includes(req.query?.lang) ? req.query.lang : (req.user?.language ?? requestLang(req)));

export const userLang = (user, fallback = "en") => user?.language ?? fallback;
export const sectionLang = (section) => (section === "FRANCOPHONE" ? "fr" : "en");

const FR = {
  // Request pipeline
  "Endpoint not found.": "Cette adresse n'existe pas.",
  "Not found.": "Introuvable.",
  "HTTPS is required.": "HTTPS est obligatoire.",
  "This application origin is not allowed.": "Cette origine d'application n'est pas autorisée.",
  "Send a JSON object with this request.": "Envoyez un objet JSON avec cette requête.",
  "The request contains invalid field names.": "La requête contient des noms de champs invalides.",
  "Invalid query parameter.": "Paramètre de requête invalide.",
  "Your role cannot perform this action.": "Votre rôle ne vous permet pas d'effectuer cette action.",
  "This record already exists or was changed by another request. Refresh and retry.": "Cet enregistrement existe déjà ou a été modifié par une autre requête. Actualisez puis réessayez.",
  "The data does not satisfy the academic record rules.": "Les données ne respectent pas les règles du dossier académique.",
  "The results database is reconnecting. Please retry in a few seconds.": "La base de données des résultats se reconnecte. Veuillez réessayer dans quelques secondes.",
  "The request could not be completed. Please retry.": "La requête n'a pas pu aboutir. Veuillez réessayer.",
  "Too many attempts. Try again in 15 minutes.": "Trop de tentatives. Réessayez dans 15 minutes.",
  "You can access only your own results.": "Vous ne pouvez consulter que vos propres résultats.",

  // Validation
  "Enter a valid email address.": "Saisissez une adresse e-mail valide.",
  "Use 8–128 characters, including a letter and a number.": "Utilisez 8 à 128 caractères, dont au moins une lettre et un chiffre.",

  // Success messages
  "Verification code queued.": "Le code de vérification a été envoyé.",
  "If a staff invitation is available, an activation code has been queued.": "Si une invitation du personnel est disponible, un code d'activation a été envoyé.",
  "If this account is eligible, a reset code has been queued.": "Si ce compte est éligible, un code de réinitialisation a été envoyé.",

  // Authentication and accounts
  "Email or password is incorrect, or the account is unavailable.": "L'adresse e-mail ou le mot de passe est incorrect, ou le compte est indisponible.",
  "Please sign in again.": "Veuillez vous reconnecter.",
  "Too many verification requests. Try again later.": "Trop de demandes de vérification. Réessayez plus tard.",
  "Too many attempts for this matricule. Try again later.": "Trop de tentatives pour ce matricule. Réessayez plus tard.",
  "No active student record matches this matricule and name, or an account already exists. Contact the administration.": "Aucun dossier d'étudiant actif ne correspond à ce matricule et à ce nom, ou un compte existe déjà. Contactez l'administration.",
  "Wait one minute before requesting another code.": "Patientez une minute avant de demander un nouveau code.",
  "Too many verification attempts.": "Trop de tentatives de vérification.",
  "This code has expired or is no longer valid.": "Ce code a expiré ou n'est plus valide.",
  "The verification code is incorrect.": "Le code de vérification est incorrect.",
  "Verify your email again before setting a password.": "Vérifiez de nouveau votre adresse e-mail avant de définir un mot de passe.",
  "The institutional record is no longer eligible.": "Le dossier de l'établissement n'est plus éligible.",
  "This invitation is unavailable.": "Cette invitation n'est plus disponible.",
  "This account is unavailable.": "Ce compte est indisponible.",
  "Current password is incorrect.": "Le mot de passe actuel est incorrect.",
  "Notification not found.": "Notification introuvable.",
  "Choose a profile photo smaller than 256 KB.": "Choisissez une photo de profil de moins de 256 Ko.",
  "Choose a JPEG or PNG profile photo.": "Choisissez une photo de profil au format JPEG ou PNG.",
  "Account not found.": "Compte introuvable.",
  "Use an institutional staff email.": "Utilisez une adresse e-mail institutionnelle du personnel.",
  "Assign at least one programme to this administrator.": "Attribuez au moins un programme à cet administrateur.",
  "Select valid programmes.": "Sélectionnez des programmes valides.",
  "You cannot assign programmes outside your own scope.": "Vous ne pouvez pas attribuer de programmes hors de votre périmètre.",
  "This email already has an institutional record.": "Cette adresse e-mail est déjà associée à un dossier de l'établissement.",
  "Administrator account not found.": "Compte administrateur introuvable.",
  "You cannot disable your own administrator account.": "Vous ne pouvez pas désactiver votre propre compte administrateur.",
  "Keep at least one active administrator.": "Conservez au moins un administrateur actif.",
  "The account owner must verify their invitation before activation.": "Le titulaire du compte doit valider son invitation avant l'activation.",

  // Academic structure and courses
  "Semester not found.": "Semestre introuvable.",
  "Only an unrestricted administrator can create a programme.": "Seul un administrateur sans restriction peut créer un programme.",
  "List the intake years that follow the programme.": "Indiquez les années d'admission qui suivent le programme.",
  "Programme not found.": "Programme introuvable.",
  "Select a valid programme and year of admission.": "Sélectionnez un programme et une année d'admission valides.",
  "Course codes use letters and digits only (e.g. INP3286).": "Les codes de cours ne contiennent que des lettres et des chiffres (p. ex. INP3286).",
  "Give the hours as {cm, td, tp, ti, total}.": "Indiquez les heures sous la forme {cm, td, tp, ti, total}.",
  "Teaching unit not found.": "Unité d'enseignement introuvable.",
  "Teaching unit codes use letters and digits only (e.g. LP313).": "Les codes d'unité d'enseignement ne contiennent que des lettres et des chiffres (p. ex. LP313).",
  "Remove the courses of this teaching unit first.": "Supprimez d'abord les cours de cette unité d'enseignement.",
  "This teaching unit has course offerings; delete them first.": "Cette unité d'enseignement comporte des cours ouverts ; supprimez-les d'abord.",
  "Course not found.": "Cours introuvable.",
  "Select a valid semester and teaching unit.": "Sélectionnez un semestre et une unité d'enseignement valides.",
  "Select up to five teachers.": "Sélectionnez au plus cinq enseignants.",
  "Select active teachers.": "Sélectionnez des enseignants actifs.",
  "Select up to 100 batches.": "Sélectionnez au plus 100 promotions.",
  "Select batches in this programme and level for the course's academic year.": "Sélectionnez des promotions de ce programme et de ce niveau pour l'année académique du cours.",
  "A selected batch is outside your administrator scope.": "Une promotion sélectionnée est hors de votre périmètre d'administration.",
  "A batch with recorded marks cannot be removed from this course.": "Une promotion ayant des notes enregistrées ne peut pas être retirée de ce cours.",
  "Only an assigned teacher can propose an assessment plan.": "Seul un enseignant affecté peut proposer un plan d'évaluation.",
  "Provide a method, procedure and weight for every assessment.": "Indiquez une méthode, une procédure et une pondération pour chaque évaluation.",
  "Wait for the administrator to review the current proposal.": "Attendez que l'administrateur examine la proposition en cours.",
  "An assessment is repeated in this proposal.": "Une évaluation est répétée dans cette proposition.",
  "Assessment weights must be between 0 and 100.": "Les pondérations des évaluations doivent être comprises entre 0 et 100.",
  "Include every assessment in the proposal.": "Incluez toutes les évaluations dans la proposition.",
  "Choose whether to approve the plan or request changes.": "Choisissez d'approuver le plan ou de demander des modifications.",
  "A complete pending assessment proposal is required.": "Une proposition d'évaluation complète et en attente est requise.",
  "Assessment weights must be approved from a teacher proposal.": "Les pondérations des évaluations doivent être approuvées à partir d'une proposition de l'enseignant.",
  "Assessment weights must total 100%.": "Les pondérations des évaluations doivent totaliser 100 %.",
  "This is not your programme.": "Ce n'est pas votre programme.",
  "The programme has not yet been made available by the administration.": "Le programme n'a pas encore été mis à disposition par l'administration.",
  "Choose the programme PDF to upload.": "Choisissez le PDF du programme à téléverser.",
  "The PDF is larger than 15 MB.": "Le PDF dépasse 15 Mo.",
  "The file is not a PDF.": "Le fichier n'est pas un PDF.",
  "Select a valid programme and academic year.": "Sélectionnez un programme et une année académique valides.",
  "Programme version not found.": "Version du programme introuvable.",
  "Create the semesters of this academic year first.": "Créez d'abord les semestres de cette année académique.",
  "This programme is outside your administrator scope.": "Ce programme est hors de votre périmètre d'administration.",
  "This batch is outside your administrator scope.": "Cette promotion est hors de votre périmètre d'administration.",
  "This course is outside your administrator scope.": "Ce cours est hors de votre périmètre d'administration.",
  "Only an administrator of the whole programme can do this.": "Seul un administrateur de tout le programme peut effectuer cette action.",
  "Select valid levels and batches.": "Sélectionnez des niveaux et des promotions valides.",
  "Select batches of the chosen programmes.": "Sélectionnez des promotions des programmes choisis.",
  "You cannot assign levels or batches outside your own scope.": "Vous ne pouvez pas attribuer de niveaux ou de promotions hors de votre périmètre.",
  "This phone cannot receive notifications.": "Ce téléphone ne peut pas recevoir de notifications.",
  "Penalty points must be between 0 and 20.": "Les points de pénalité doivent être compris entre 0 et 20.",
  "The final results of this semester are not published.": "Les résultats finaux de ce semestre ne sont pas publiés.",
  "Publish the final results of the whole class before opening the resit session.": "Publiez les résultats finaux de toute la classe avant d'ouvrir la session de rattrapage.",
  "Every student of this class validated the semester: no resit is needed.": "Tous les étudiants de cette classe ont validé le semestre : aucun rattrapage n'est nécessaire.",
  "This student is outside your administrator scope.": "Cet étudiant est hors de votre périmètre d'administration.",
  "This course is not assigned to you.": "Ce cours ne vous est pas affecté.",
  "Use an academic year such as 2026–2027.": "Utilisez une année académique du type 2026–2027.",

  // Marks and corrections
  "Select one of your own published marks.": "Sélectionnez l'une de vos notes publiées.",
  "Select one of your own courses.": "Sélectionnez l'un de vos cours.",
  "Select at most 20 items for one report.": "Sélectionnez au plus 20 éléments pour un même signalement.",
  "Select at least one of your published marks.": "Sélectionnez au moins une de vos notes publiées.",
  "Choose the file to attach.": "Choisissez le fichier à joindre.",
  "The attachment is larger than 5 MB.": "La pièce jointe dépasse 5 Mo.",
  "Attach a PDF, JPEG or PNG file.": "Joignez un fichier PDF, JPEG ou PNG.",
  "Report not found.": "Signalement introuvable.",
  "A proof can be attached only once, while the report is open.": "Une pièce justificative ne peut être jointe qu'une seule fois, tant que le signalement est ouvert.",
  "This report has no attachment.": "Ce signalement n'a pas de pièce jointe.",
  "Open report not found among the reports filed to your office.": "Signalement ouvert introuvable parmi ceux adressés à votre service.",
  "This authorisation has already been used.": "Cette autorisation a déjà été utilisée.",
  "Mark not found.": "Note introuvable.",
  "Draft marks do not need correction permission.": "Les notes en brouillon ne nécessitent pas d'autorisation de correction.",
  "Student record not found.": "Dossier de l'étudiant introuvable.",
  "No active administrator is assigned to this programme.": "Aucun administrateur actif n'est affecté à ce programme.",
  "An active request already exists.": "Une demande active existe déjà.",
  "This request is no longer pending.": "Cette demande n'est plus en attente.",
  "Requesting teacher account not found.": "Compte de l'enseignant demandeur introuvable.",
  "Unknown assessment for this course.": "Évaluation inconnue pour ce cours.",
  "Provide 1–500 student marks.": "Fournissez de 1 à 500 notes d'étudiants.",
  "Only a resit accepts an absence.": "Seul un rattrapage accepte une absence.",
  "A student is repeated in this list.": "Un étudiant est répété dans cette liste.",
  "A student is not actively enrolled in this course.": "Un étudiant n'est pas inscrit activement à ce cours.",
  "The mark no longer exists. Refresh before saving.": "Cette note n'existe plus. Actualisez avant d'enregistrer.",
  "Use an authorised correction to change a submitted mark.": "Utilisez une correction autorisée pour modifier une note soumise.",
  "An active administrator authorisation for this mark is required.": "Une autorisation active d'un administrateur est requise pour cette note.",
  "There are no draft marks to submit.": "Il n'y a aucune note en brouillon à soumettre.",
  "This mark has changed. Refresh before saving.": "Cette note a changé. Actualisez avant d'enregistrer.",
  "Marks must follow submission, validation and publication in order.": "Les notes doivent suivre dans l'ordre la soumission, la validation et la publication.",
  "An empty mark cannot be approved.": "Une note vide ne peut pas être approuvée.",
  "No students are enrolled in this course.": "Aucun étudiant n'est inscrit à ce cours.",
  "Enter every enrolled student’s mark before submitting the list.": "Saisissez la note de chaque étudiant inscrit avant de soumettre la liste.",

  // Results, positions, attestations
  "Attestation not found.": "Attestation introuvable.",
  "Too many verification requests.": "Trop de demandes de vérification.",
  "Select a valid semester and batch.": "Sélectionnez un semestre et une promotion valides.",
  "No students in this class for this semester.": "Aucun étudiant dans cette classe pour ce semestre.",
  "Publish final results for the entire batch before calculating positions.": "Publiez les résultats finaux de toute la promotion avant de calculer les rangs.",
  "Calculate current positions for the complete published batch first.": "Calculez d'abord les rangs actuels pour toute la promotion publiée.",
  "Select a valid semester.": "Sélectionnez un semestre valide.",
  "No students in this batch.": "Aucun étudiant dans cette promotion.",
  "No courses in this semester for these students.": "Aucun cours ce semestre pour ces étudiants.",
  "Calculate final marks first.": "Calculez d'abord les notes finales.",
  "Validate final results before publishing.": "Validez les résultats finaux avant de les publier.",
  "Assessment marks changed. Recalculate the final results.": "Les notes des évaluations ont changé. Recalculez les résultats finaux.",
  "The semester is not complete for this class: publish the final results and the positions of every student first.": "Le semestre n'est pas terminé pour cette classe : publiez d'abord les résultats finaux et les rangs de tous les étudiants.",
  "No published results for this semester.": "Aucun résultat publié pour ce semestre.",

  // Students
  "Student not found.": "Étudiant introuvable.",
  "Results Officers can update the academic status only.": "Les responsables des résultats ne peuvent modifier que le statut académique.",
  "The matricule must match the admission year of the selected batch.": "Le matricule doit correspondre à l'année d'admission de la promotion sélectionnée.",
  "This matricule already belongs to another student.": "Ce matricule appartient déjà à un autre étudiant.",
  "A registered student email can only be changed through a verified identity update.": "L'adresse e-mail d'un étudiant inscrit ne peut être modifiée que par une mise à jour d'identité vérifiée.",
  "This email already belongs to another student.": "Cette adresse e-mail appartient déjà à un autre étudiant.",
  "This email already belongs to another account.": "Cette adresse e-mail appartient déjà à un autre compte.",
  "Select a valid batch.": "Sélectionnez une promotion valide.",
  "This student has marks in current-year courses from the existing batch and cannot be moved yet.": "Cet étudiant a des notes dans des cours de l'année en cours de sa promotion actuelle et ne peut pas encore être déplacé.",
  "Select valid enrolment courses.": "Sélectionnez des cours d'inscription valides.",
  "Import 1–500 student records.": "Importez de 1 à 500 dossiers d'étudiants.",
  "Set the current semester before importing students.": "Définissez le semestre en cours avant d'importer des étudiants.",
};

// Messages that carry values: [English pattern, French template with $1, $2 ...].
const PATTERNS = [
  [/^(.+) already exists in (.+)\.$/, "$1 existe déjà dans $2."],
  [/^(.+) is not a course of (.+)\.$/, "$1 n'est pas un cours de $2."],
  [/^(.+) already has (.+) mark\(s\); a course with results cannot be deleted\.$/, "$1 a déjà $2 note(s) ; un cours ayant des résultats ne peut pas être supprimé."],
  [/^(.+) belongs to S(.+); open it in semester (.+) of a year\.$/, "$1 appartient au S$2 ; ouvrez-le dans le semestre $3 d'une année."],
  [/^Attestation (.+) is not awaiting a signature\.$/, "L'attestation $1 n'est pas en attente de signature."],
  [/^The result of (.+) changed after (.+) was issued; issue the attestations again\.$/, "Le résultat de $1 a changé après l'émission de $2 ; émettez de nouveau les attestations."],
  [/^The assessment plan for (.+) must be approved before calculation\.$/, "Le plan d'évaluation de $1 doit être approuvé avant le calcul."],
  [/^No courses in this semester for (.+)\.$/, "Aucun cours ce semestre pour $1."],
  [/^Duplicate institutional record: (.+)$/, "Dossier institutionnel en double : $1"],
  [/^Unknown programme for (.+): (.+)\.$/, "Programme inconnu pour $1 : $2."],
  [/^(.+): this programme is outside your administrator scope\.$/, "$1 : ce programme est hors de votre périmètre d'administration."],
  [/^Unknown cohort for (.+): (.+)\.$/, "Promotion inconnue pour $1 : $2."],
  [/^The academic year (.+) \(admission of (.+)\) does not exist\.$/, "L'année académique $1 (admission de $2) n'existe pas."],
  [/^(.+) must match the admission year (.+) \(e\.g\. (.+)\)\.$/, "$1 doit correspondre à l'année d'admission $2 (p. ex. $3)."],
  [/^(.+): admission (.+) is not studying in (.+)\.$/, "$1 : les étudiants admis en $2 ne suivent pas de formation en $3."],
  [/^Unknown enrolment course for (.+)\.$/, "Cours d'inscription inconnu pour $1."],
  [/^Assessment weights of (.+) must total 100%\.$/, "Les pondérations des évaluations de $1 doivent totaliser 100 %."],
  [/^Students admitted in (.+) do not follow (.+)\.$/, "Les étudiants admis en $1 ne suivent pas $2."],
  [/^A required mark is not published: (.+), (.+), (.+)\.$/, "Une note requise n'est pas publiée : $1, $2, $3."],
  [/^Use an institutional email address \((.+)\)\.$/, "Utilisez une adresse e-mail institutionnelle ($1)."],
  [/^Scores must be numbers between 0 and (.+)\.$/, "Les notes doivent être des nombres compris entre 0 et $1."],
  // Validation helpers: the field name is translated through FIELDS.
  [/^Enter a valid (.+)\.$/, (_, f) => `Saisissez une valeur valide pour « ${field(f)} ».`],
  [/^Select a valid (.+)\.$/, (_, f) => `Sélectionnez une valeur valide pour « ${field(f)} ».`],
  [/^Select 1–(\d+) (.+)\.$/, (_, n, f) => `Sélectionnez de 1 à ${n} éléments (${field(f)}).`],
  [/^(.+) must be a whole number between (.+) and (.+)\.$/, (_, f, a, b) => `« ${field(f)} » doit être un nombre entier compris entre ${a} et ${b}.`],
];

// Field names used by the validation helpers (the label argument); unknown names stay in English.
const FIELDS = {
  programme: "programme", semester: "semestre", batch: "promotion", course: "cours", "academic year": "année académique",
  matricule: "matricule", mark: "note", "course title": "intitulé du cours", assessment: "évaluation", Coefficient: "coefficient",
  "verification request": "demande de vérification", "teaching unit": "unité d'enseignement", "teaching unit title": "intitulé de l'unité d'enseignement",
  student: "étudiant", "student name": "nom de l'étudiant", name: "nom", "language stream": "section linguistique", account: "compte",
  Credits: "crédits", "course code": "code du cours", cohort: "promotion", "teaching unit code": "code de l'unité d'enseignement",
  teacher: "enseignant", status: "statut", "staff role": "rôle du personnel", "staff name": "nom du personnel", "signatory title": "titre du signataire",
  section: "section", role: "rôle", "return reason": "motif du retour", response: "réponse", resource: "ressource", request: "demande",
  "report type": "type de signalement", reference: "référence", "publication state": "état de publication", "programme version": "version du programme",
  "programme code": "code du programme", marks: "notes", "last name": "nom", language: "langue", keyword: "mot-clé", justification: "justification",
  identifier: "identifiant", "first name": "prénom", "evaluation procedure": "procédure d'évaluation", "evaluation method": "méthode d'évaluation",
  "enrolment status": "statut d'inscription", enquiry: "signalement", email: "adresse e-mail", description: "description", degree: "diplôme",
  decision: "décision", "decision explanation": "explication de la décision", "correction reason": "motif de la correction", "penalty reason": "motif de la pénalité",
  "change request": "demande de modification", attestations: "attestations", attestation: "attestation", "administrator name": "nom de l'administrateur",
  action: "action", "Maximum score": "note maximale", Limit: "limite", Level: "niveau", Duration: "durée", "Curriculum semester": "semestre du programme",
};
const field = (f) => FIELDS[f] ?? f;

// The French text of an English message; the English text itself when there is no translation.
export function translate(message, lang) {
  if (lang !== "fr" || typeof message !== "string") return message;
  if (FR[message]) return FR[message];
  for (const [pattern, to] of PATTERNS) {
    const match = message.match(pattern);
    if (match) return typeof to === "function" ? to(...match) : message.replace(pattern, to).replace("(none given)", "(non indiqué)").replace("a programme", "un programme");
  }
  return message;
}

export const hasTranslation = (message) => translate(message, "fr") !== message;

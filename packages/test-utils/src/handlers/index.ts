import { privacyHandlers } from "./privacy"
import { legalHandlers } from "./legal"
import { studentCardHandlers } from "./student-card"
import { achievementsHandlers } from "./achievements"
import { honoursHandlers } from "./honours"
import { studentProfilesHandlers } from "./student-profiles"
import { adminAiHandlers } from "./admin-ai"
import { aiHandlers } from "./ai"
import { assessmentsHandlers } from "./assessments"
import { broadcastsHandlers } from "./broadcasts"
import { certificatesHandlers } from "./certificates"
import { classworkHandlers } from "./classwork"
import { temporaryMarksHandlers } from "./temporary-marks"
import { compositionHandlers } from "./composition"
import { curriculumHandlers } from "./curriculum"
import { meSyncHandlers } from "./me-sync"
import { adminJobsHandlers } from "./admin-jobs"
import { adminLogsHandlers } from "./admin-logs"
import { mcpActivityHandlers } from "./mcp-activity"
import { adminKnowledgeHandlers } from "./admin-knowledge"
import { dashboardHandlers } from "./dashboard"
import { filesHandlers } from "./files"
import { sharingHandlers } from "./sharing"
import { flashcardsHandlers } from "./flashcards"
import { idHandlers } from "./id"
import { idAdminHandlers } from "./id-admin"
import { idFactorsHandlers } from "./id-factors"
import { idPersonalTokensHandlers } from "./id-personal-tokens"
import { adminMigrationHandlers } from "./admin-migration"
import { adminVaultHandlers } from "./admin-vault"
import { adminEssayKeysHandlers } from "./admin-essay-keys"
import { libraryHandlers } from "./library"
import { lessonSourcesHandlers } from "./lesson-sources"
import { linksHandlers } from "./links"
import { lmsAuthoringHandlers } from "./lms-authoring"
import { lmsLearningHandlers } from "./lms-learning"
import { lmsImsccHandlers } from "./lms-imscc"
import { lmsInteractiveHandlers } from "./lms-interactive"
import { lmsSettingsHandlers } from "./lms-settings"
import { lmsEmbedOriginsHandlers } from "./lms-embed-origins"
import { lmsBadgesHandlers } from "./lms-badges"
import { lmsCertificatesHandlers } from "./lms-certificates"
import { lmsEngagementHandlers } from "./lms-engagement"
import { lmsTranslationsHandlers } from "./lms-translations"
import { lmsWidgetsHandlers } from "./lms-widgets"
import { marksHandlers } from "./marks"
import { groupRatingHandlers } from "./group-rating"
import { notebooksHandlers } from "./notebooks"
import { notificationsHandlers } from "./notifications"
import { oauthHandlers } from "./oauth"
import { publicHandlers } from "./public"
import { pushHandlers } from "./push"
import { registrationHandlers } from "./registration"
import { scheduleHandlers } from "./schedule"
import { presentationPlansHandlers } from "./presentation-plans"
import { staffSubjectsHandlers } from "./staff-subjects"
import { subjectMaterialsHandlers } from "./subject-materials"
import { groupProgressHandlers } from "./group-progress"
import { myGroupHandlers } from "./my-group"
import { spGroupsHandlers } from "./sp-groups"
import { teachersHandlers } from "./teachers"
import { webSearchHandlers } from "./web-search"
import { workOffsMeHandlers } from "./work-offs-me"
import { excusesHandlers } from "./excuses"
import { workOffsStaffHandlers } from "./work-offs-staff"
import { adminWorkOffsHandlers } from "./work-offs-admin"
import { loginCuesHandlers } from "./login-cues"
import { appMapHandlers } from "./app-map"
import { adminPromptsHandlers } from "./admin-prompts"
import { adminAiHarnessHandlers } from "./admin-ai-harness"
import { clientConfigHandlers } from "./client-config"
import { botPostsHandlers } from "./bot-posts"
import { botsHandlers } from "./bots"
import { feedbackHandlers } from "./feedback"
import { facesHandlers } from "./faces"
import { onboardingHandlers } from "./onboarding"
import { adminFeedbackHandlers } from "./admin-feedback"

export { errorHandlers } from "./errors"
export { applyOutlineOps } from "./lms-authoring"
export { resetAssessments } from "./assessments"
export { resetTemporaryMarks } from "./temporary-marks"
export { resetMeSyncState } from "./me-sync"
export { certificatesImported, resetCertificatesState, setCertificatesStaffForbidden } from "./certificates"
export { resetAdminJobs } from "./admin-jobs"
export { personalTokenSecret, resetPersonalTokens } from "./id-personal-tokens"
export { resetAdminMigration, setAdminMigration } from "./admin-migration"
export { resetAdminVault } from "./admin-vault"
export { resetAdminEssayKeys } from "./admin-essay-keys"
export { aiConnectorsFixture, aiPipelinesFixture, aiRequestsFixture } from "./admin-ai-harness"
export { resetFaces, setMyFace } from "./faces"
export {
  onboardingCalls,
  resetOnboarding,
  setOnboarding,
  setOnboardingEmisEntries,
  setWelcomeTourCompleted,
  welcomeTourCompleteCalls,
} from "./onboarding"
export { resetAdminKnowledge } from "./admin-knowledge"
export { resetAdminAiState } from "./admin-ai"
export { resetAiProjectsState } from "./ai-projects"
export { aiTurnStream } from "./ai"
export { countriesHandlers } from "./countries"
export { todayHandlers } from "./today"
export { resetCreatedFiles, storedObjects } from "./files"
export {
  notebookFixtureSources,
  resetNotebooksState,
  seedNotebookSource,
  setCourseApplyMode,
  setCourseWorkspaceReadOnly,
  type CourseApplyMode,
} from "./notebooks"
export { userForRequest } from "./id"
export { resetImsccImports } from "./lms-imscc"
export { h5pPackageFixture } from "./lms-interactive"
export { badgePublicFixture, earnedBadgeFixture, myBadgesFixture } from "./lms-badges"
export { certSettingsFixture, resetLmsCertificatesState } from "./lms-certificates"
export { engagementSummaryFixture, resetEngagementState } from "./lms-engagement"
export { lmsTutorExplainRequests, lmsTutorRequests, resetLmsWidgetsState } from "./lms-widgets"
export { courseLandingFixture, courseSettingsFixture, resetLmsSettings } from "./lms-settings"
export {
  currentFactors,
  resetFactorsState,
  setFactorsState,
  TOTP_TEST_RECOVERY_CODES,
  TOTP_TEST_SECRET,
} from "./id-factors"
export {
  getLibraryActor,
  getUniLibrary,
  resetLibraryState,
  seedLibraryItem,
  setLibraryActor,
  setUniLibrary,
  type LibraryActorSpec,
} from "./library"
export { resetPresentationPlansState } from "./presentation-plans"
export { resetLessonSourcesState } from "./lesson-sources"
export { feedbackFixtures } from "./feedback"
export { resetStaffSubjectsState } from "./staff-subjects"
export { currentExcuses, resetExcusesState, seedExcuse } from "./excuses"
export { resetWorkOffsStaffState, seedStaffWorkOffs, staffWorkOffsOf } from "./work-offs-staff"
export { resetSubjectMaterialsState } from "./subject-materials"
export { resetTeacherContacts, resetTeacherPhotos, teacherPhotoUploads, type TeacherPhotoUpload } from "./teachers"
export { groupPhotoExports } from "./schedule"
export { pushSubscriptions, resetPushSubscriptions } from "./push"
export { currentWebQuota, resetWebSearchState, setWebQuota, spendWebSearch } from "./web-search"
export { apiUrl, notFound, paginate, problem } from "./utils"
export {
  adminAiHandlers,
  aiHandlers,
  assessmentsHandlers,
  broadcastsHandlers,
  certificatesHandlers,
  classworkHandlers,
  compositionHandlers,
  curriculumHandlers,
  meSyncHandlers,
  adminJobsHandlers,
  adminLogsHandlers,
  mcpActivityHandlers,
  adminKnowledgeHandlers,
  dashboardHandlers,
  filesHandlers,
  flashcardsHandlers,
  idAdminHandlers,
  idFactorsHandlers,
  idPersonalTokensHandlers,
  adminMigrationHandlers,
  adminVaultHandlers,
  adminEssayKeysHandlers,
  idHandlers,
  libraryHandlers,
  lessonSourcesHandlers,
  linksHandlers,
  lmsAuthoringHandlers,
  lmsLearningHandlers,
  lmsImsccHandlers,
  lmsInteractiveHandlers,
  lmsSettingsHandlers,
  lmsBadgesHandlers,
  lmsCertificatesHandlers,
  lmsEngagementHandlers,
  lmsTranslationsHandlers,
  lmsWidgetsHandlers,
  marksHandlers,
  notebooksHandlers,
  notificationsHandlers,
  oauthHandlers,
  publicHandlers,
  pushHandlers,
  registrationHandlers,
  scheduleHandlers,
  staffSubjectsHandlers,
  presentationPlansHandlers,
  subjectMaterialsHandlers,
  teachersHandlers,
  groupProgressHandlers,
  myGroupHandlers,
  spGroupsHandlers,
  webSearchHandlers,
  workOffsMeHandlers,
  excusesHandlers,
  workOffsStaffHandlers,
  adminWorkOffsHandlers,
  loginCuesHandlers,
  appMapHandlers,
  adminPromptsHandlers,
  adminAiHarnessHandlers,
  clientConfigHandlers,
  botPostsHandlers,
  botsHandlers,
  legalHandlers,
  privacyHandlers,
}

/**
 * Handlers for every endpoint of backend/openapi/openapi.json, matched against `TEST_API_URL`.
 * `compositionHandlers` come first so `GET /v1/admin/groups/stats` is not taken for `GET /v1/admin/groups/:id`.
 */
export const allHandlers = [
  ...sharingHandlers,
  ...compositionHandlers,
  ...oauthHandlers,
  ...idHandlers,
  ...idFactorsHandlers,
  ...idPersonalTokensHandlers,
  ...adminMigrationHandlers,
  ...adminVaultHandlers,
  ...adminEssayKeysHandlers,
  ...idAdminHandlers,
  ...registrationHandlers,
  ...loginCuesHandlers,
  ...appMapHandlers,
  ...adminPromptsHandlers,
  ...adminAiHarnessHandlers,
  ...clientConfigHandlers,
  ...botPostsHandlers,
  ...botsHandlers,
  ...feedbackHandlers,
  ...adminFeedbackHandlers,
  ...scheduleHandlers,
  ...curriculumHandlers,
  ...meSyncHandlers,
  ...adminJobsHandlers,
  ...adminLogsHandlers,
  ...mcpActivityHandlers,
  ...adminKnowledgeHandlers,
  ...teachersHandlers,
  ...groupProgressHandlers,
  ...myGroupHandlers,
  ...spGroupsHandlers,
  ...temporaryMarksHandlers,
  ...classworkHandlers,
  ...workOffsMeHandlers,
  ...excusesHandlers,
  ...workOffsStaffHandlers,
  ...adminWorkOffsHandlers,
  ...marksHandlers,
  ...groupRatingHandlers,
  ...assessmentsHandlers,
  ...filesHandlers,
  ...lessonSourcesHandlers,
  ...linksHandlers,
  ...publicHandlers,
  ...notificationsHandlers,
  ...pushHandlers,
  ...broadcastsHandlers,
  ...certificatesHandlers,
  ...webSearchHandlers,
  ...adminAiHandlers,
  ...facesHandlers,
  ...onboardingHandlers,
  ...aiHandlers,
  ...flashcardsHandlers,
  ...dashboardHandlers,
  ...notebooksHandlers,
  ...lmsImsccHandlers,
  ...lmsInteractiveHandlers,
  ...lmsSettingsHandlers,
  ...lmsEmbedOriginsHandlers,
  ...lmsBadgesHandlers,
  ...lmsCertificatesHandlers,
  ...lmsEngagementHandlers,
  ...lmsTranslationsHandlers,
  ...lmsWidgetsHandlers,
  ...lmsLearningHandlers,
  ...lmsAuthoringHandlers,
  ...libraryHandlers,
  ...subjectMaterialsHandlers,
  ...staffSubjectsHandlers,
  ...presentationPlansHandlers,
  ...achievementsHandlers,
  ...honoursHandlers,
  ...studentProfilesHandlers,
  ...studentCardHandlers,
  ...legalHandlers,
  ...privacyHandlers,
]
export { notHeadStudentResponse } from "./group-progress"
export { resetSharing, sharingState } from "./sharing"
export { resetStudentCardTokens } from "./student-card"
export {
  profilePrivacyConfirmed,
  resetProfilePrivacy,
  studentProfileFixture,
  studentSearchFixture,
} from "./student-profiles"

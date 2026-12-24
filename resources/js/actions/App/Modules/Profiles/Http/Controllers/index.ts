import ProfileController from './ProfileController'
import CvDocumentController from './CvDocumentController'
import OnboardingController from './OnboardingController'
import SkillsController from './SkillsController'
import ProfileImportController from './ProfileImportController'
import SourceDataController from './SourceDataController'
import SearchProfileController from './SearchProfileController'

const Controllers = {
    ProfileController: Object.assign(ProfileController, ProfileController),
    CvDocumentController: Object.assign(CvDocumentController, CvDocumentController),
    OnboardingController: Object.assign(OnboardingController, OnboardingController),
    SkillsController: Object.assign(SkillsController, SkillsController),
    ProfileImportController: Object.assign(ProfileImportController, ProfileImportController),
    SourceDataController: Object.assign(SourceDataController, SourceDataController),
    SearchProfileController: Object.assign(SearchProfileController, SearchProfileController),
}

export default Controllers
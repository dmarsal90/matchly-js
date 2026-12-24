import ProfileController from './ProfileController'
import SecurityController from './SecurityController'
import ExtensionController from './ExtensionController'

const Settings = {
    ProfileController: Object.assign(ProfileController, ProfileController),
    SecurityController: Object.assign(SecurityController, SecurityController),
    ExtensionController: Object.assign(ExtensionController, ExtensionController),
}

export default Settings
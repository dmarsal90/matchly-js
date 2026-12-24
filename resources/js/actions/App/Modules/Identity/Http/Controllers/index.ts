import OAuthController from './OAuthController'
import Settings from './Settings'
import PrivacyController from './PrivacyController'

const Controllers = {
    OAuthController: Object.assign(OAuthController, OAuthController),
    Settings: Object.assign(Settings, Settings),
    PrivacyController: Object.assign(PrivacyController, PrivacyController),
}

export default Controllers
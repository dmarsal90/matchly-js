import WebVitalController from './WebVitalController'
import LocaleController from './LocaleController'

const Controllers = {
    WebVitalController: Object.assign(WebVitalController, WebVitalController),
    LocaleController: Object.assign(LocaleController, LocaleController),
}

export default Controllers
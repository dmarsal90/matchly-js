import UnsubscribeController from './UnsubscribeController'
import CompanyRadarController from './CompanyRadarController'
import AlertController from './AlertController'

const Controllers = {
    UnsubscribeController: Object.assign(UnsubscribeController, UnsubscribeController),
    CompanyRadarController: Object.assign(CompanyRadarController, CompanyRadarController),
    AlertController: Object.assign(AlertController, AlertController),
}

export default Controllers
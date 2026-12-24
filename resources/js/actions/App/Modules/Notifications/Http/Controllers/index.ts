import NotificationController from './NotificationController'
import NotificationPreferencesController from './NotificationPreferencesController'

const Controllers = {
    NotificationController: Object.assign(NotificationController, NotificationController),
    NotificationPreferencesController: Object.assign(NotificationPreferencesController, NotificationPreferencesController),
}

export default Controllers
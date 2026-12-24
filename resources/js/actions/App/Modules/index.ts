import Shared from './Shared'
import Jobs from './Jobs'
import Applications from './Applications'
import Alerts from './Alerts'
import Identity from './Identity'
import Profiles from './Profiles'
import Matching from './Matching'
import Notifications from './Notifications'
import AI from './AI'

const Modules = {
    Shared: Object.assign(Shared, Shared),
    Jobs: Object.assign(Jobs, Jobs),
    Applications: Object.assign(Applications, Applications),
    Alerts: Object.assign(Alerts, Alerts),
    Identity: Object.assign(Identity, Identity),
    Profiles: Object.assign(Profiles, Profiles),
    Matching: Object.assign(Matching, Matching),
    Notifications: Object.assign(Notifications, Notifications),
    AI: Object.assign(AI, AI),
}

export default Modules
import Fortify from './Fortify'
import Passkeys from './Passkeys'
import Horizon from './Horizon'

const Laravel = {
    Fortify: Object.assign(Fortify, Fortify),
    Passkeys: Object.assign(Passkeys, Passkeys),
    Horizon: Object.assign(Horizon, Horizon),
}

export default Laravel
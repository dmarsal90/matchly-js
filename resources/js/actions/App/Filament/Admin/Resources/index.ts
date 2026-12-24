import AtsCompanies from './AtsCompanies'
import IngestionRuns from './IngestionRuns'
import JobListings from './JobListings'
import Sources from './Sources'
import Users from './Users'

const Resources = {
    AtsCompanies: Object.assign(AtsCompanies, AtsCompanies),
    IngestionRuns: Object.assign(IngestionRuns, IngestionRuns),
    JobListings: Object.assign(JobListings, JobListings),
    Sources: Object.assign(Sources, Sources),
    Users: Object.assign(Users, Users),
}

export default Resources
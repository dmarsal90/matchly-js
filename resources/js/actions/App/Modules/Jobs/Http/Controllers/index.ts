import SitemapController from './SitemapController'
import JobController from './JobController'

const Controllers = {
    SitemapController: Object.assign(SitemapController, SitemapController),
    JobController: Object.assign(JobController, JobController),
}

export default Controllers
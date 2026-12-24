import SharedReportController from './SharedReportController'
import SavedJobController from './SavedJobController'
import CompanyNoteController from './CompanyNoteController'
import InsightsController from './InsightsController'
import ApplicationController from './ApplicationController'
import SpontaneousController from './SpontaneousController'
import ApplicationEventController from './ApplicationEventController'
import InterviewPrepController from './InterviewPrepController'
import InterviewAnswerController from './InterviewAnswerController'
import QuickApplyController from './QuickApplyController'
import ExtensionApiController from './ExtensionApiController'

const Controllers = {
    SharedReportController: Object.assign(SharedReportController, SharedReportController),
    SavedJobController: Object.assign(SavedJobController, SavedJobController),
    CompanyNoteController: Object.assign(CompanyNoteController, CompanyNoteController),
    InsightsController: Object.assign(InsightsController, InsightsController),
    ApplicationController: Object.assign(ApplicationController, ApplicationController),
    SpontaneousController: Object.assign(SpontaneousController, SpontaneousController),
    ApplicationEventController: Object.assign(ApplicationEventController, ApplicationEventController),
    InterviewPrepController: Object.assign(InterviewPrepController, InterviewPrepController),
    InterviewAnswerController: Object.assign(InterviewAnswerController, InterviewAnswerController),
    QuickApplyController: Object.assign(QuickApplyController, QuickApplyController),
    ExtensionApiController: Object.assign(ExtensionApiController, ExtensionApiController),
}

export default Controllers
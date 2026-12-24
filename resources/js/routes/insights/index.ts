import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import share8fb4b4 from './share'
/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::index
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:30
* @route '/insights'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/insights',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::index
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:30
* @route '/insights'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::index
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:30
* @route '/insights'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::index
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:30
* @route '/insights'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::index
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:30
* @route '/insights'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::index
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:30
* @route '/insights'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::index
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:30
* @route '/insights'
*/
indexForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

index.form = indexForm

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::plan
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:46
* @route '/insights/plan.ics'
*/
export const plan = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: plan.url(options),
    method: 'get',
})

plan.definition = {
    methods: ["get","head"],
    url: '/insights/plan.ics',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::plan
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:46
* @route '/insights/plan.ics'
*/
plan.url = (options?: RouteQueryOptions) => {
    return plan.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::plan
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:46
* @route '/insights/plan.ics'
*/
plan.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: plan.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::plan
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:46
* @route '/insights/plan.ics'
*/
plan.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: plan.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::plan
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:46
* @route '/insights/plan.ics'
*/
const planForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: plan.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::plan
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:46
* @route '/insights/plan.ics'
*/
planForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: plan.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::plan
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:46
* @route '/insights/plan.ics'
*/
planForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: plan.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

plan.form = planForm

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::share
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
export const share = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: share.url(options),
    method: 'post',
})

share.definition = {
    methods: ["post"],
    url: '/insights/share',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::share
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
share.url = (options?: RouteQueryOptions) => {
    return share.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::share
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
share.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: share.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::share
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
const shareForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: share.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::share
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
shareForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: share.url(options),
    method: 'post',
})

share.form = shareForm

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::report
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:73
* @route '/insights/report'
*/
export const report = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: report.url(options),
    method: 'get',
})

report.definition = {
    methods: ["get","head"],
    url: '/insights/report',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::report
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:73
* @route '/insights/report'
*/
report.url = (options?: RouteQueryOptions) => {
    return report.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::report
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:73
* @route '/insights/report'
*/
report.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: report.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::report
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:73
* @route '/insights/report'
*/
report.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: report.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::report
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:73
* @route '/insights/report'
*/
const reportForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: report.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::report
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:73
* @route '/insights/report'
*/
reportForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: report.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InsightsController::report
* @see app/Modules/Applications/Http/Controllers/InsightsController.php:73
* @route '/insights/report'
*/
reportForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: report.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

report.form = reportForm

const insights = {
    index: Object.assign(index, index),
    plan: Object.assign(plan, plan),
    share: Object.assign(share, share8fb4b4),
    report: Object.assign(report, report),
}

export default insights
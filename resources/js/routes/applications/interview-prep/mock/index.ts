import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::review
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:81
* @route '/applications/{application}/interview-prep/mock/review'
*/
export const review = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: review.url(args, options),
    method: 'post',
})

review.definition = {
    methods: ["post"],
    url: '/applications/{application}/interview-prep/mock/review',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::review
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:81
* @route '/applications/{application}/interview-prep/mock/review'
*/
review.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { application: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { application: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            application: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        application: typeof args.application === 'object'
        ? args.application.id
        : args.application,
    }

    return review.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::review
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:81
* @route '/applications/{application}/interview-prep/mock/review'
*/
review.post = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: review.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::review
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:81
* @route '/applications/{application}/interview-prep/mock/review'
*/
const reviewForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: review.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::review
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:81
* @route '/applications/{application}/interview-prep/mock/review'
*/
reviewForm.post = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: review.url(args, options),
    method: 'post',
})

review.form = reviewForm

const mock = {
    review: Object.assign(review, review),
}

export default mock
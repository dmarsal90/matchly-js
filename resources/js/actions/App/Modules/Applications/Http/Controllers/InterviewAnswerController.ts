import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
export const mock = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: mock.url(args, options),
    method: 'get',
})

mock.definition = {
    methods: ["get","head"],
    url: '/applications/{application}/interview-prep/mock',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mock.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return mock.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mock.get = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: mock.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mock.head = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: mock.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
const mockForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: mock.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mockForm.get = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: mock.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mockForm.head = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: mock.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

mock.form = mockForm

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

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::update
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
export const update = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/applications/{application}/interview-prep/answer',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::update
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
update.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return update.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::update
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
update.put = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::update
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
const updateForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::update
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
updateForm.put = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
export const feedback = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: feedback.url(args, options),
    method: 'post',
})

feedback.definition = {
    methods: ["post"],
    url: '/applications/{application}/interview-prep/feedback',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
feedback.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return feedback.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
feedback.post = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: feedback.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
const feedbackForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: feedback.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
feedbackForm.post = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: feedback.url(args, options),
    method: 'post',
})

feedback.form = feedbackForm

const InterviewAnswerController = { mock, review, update, feedback }

export default InterviewAnswerController
// The values of the PHP enums, which the filter panel renders.
const list = (values: string) => values.split(',');

export const jobOptions = {
    work_mode: list('remote,hybrid,onsite'),
    scope: list('worldwide,region,country_restricted'),
    type: list('full_time,part_time,contract,freelance,internship,temporary'),
    role: list('frontend,backend,fullstack,mobile,devops,data_engineer,data_scientist,data_analyst,machine_learning,qa,security,designer,product_manager,project_manager,engineering_manager,marketing,sales,customer_support,content_writer,recruiter,finance,operations'),
    category: list('software_development,devops,data,qa,security,design,product,marketing,sales,customer_support,writing,human_resources,finance,legal,operations,education,healthcare,other'),
    seniority: list('intern,junior,mid,senior,lead,manager,director,executive'),
    posted: list('24h,3d,7d,14d,30d'),
    sort: list('newest,relevance,salary,match'),
    group: list('category,role,source'),
    per_page: [10, 20, 50],
    currencies: list('USD,EUR,GBP,CAD,AUD,CHF,BRL,INR,PLN'),
};

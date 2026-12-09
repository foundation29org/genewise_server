// functions for each call of the api on Lang. The list of languages is static (no database)

'use strict'

// languages available (same list and order the API returned from the database)
const LANGS = [
	{ name: 'English', code: 'en' },
	{ name: 'Español', code: 'es' },
	{ name: 'Français', code: 'fr' },
	{ name: 'Italiano', code: 'it' },
	{ name: 'Deutsch', code: 'de' },
	{ name: 'Português', code: 'pt' }
]

/**
 * @api {get} https://raitogpt2.azurewebsites.net/api/langs/ Get languages
 * @apiName getLangs
 * @apiDescription This method return the languages available in raito. you get a list of languages, and for each one you have the name and the code.
 * We currently have 6 languages. The current languages are:
 * * English: en
 * * Spanish: es
 * * French: fr
 * * Italian: it
 * * German: de
 * * Portuguese: pt
 * @apiGroup Languages
 * @apiVersion 1.0.0
 * @apiExample {js} Example usage:
 *   this.http.get('https://raitogpt2.azurewebsites.net/api/langs)
 *    .subscribe( (res : any) => {
 *      console.log('languages: '+ res.listLangs);
 *     }, (err) => {
 *      ...
 *     }
 *
 * @apiSuccessExample Success-Response:
 * HTTP/1.1 200 OK
 * [
 *   {
 *     "name": "English",
 *     "code": "en"
 *   },
 *   {
 *     "name": "Español",
 *     "code": "es"
 *   },
 *   {
 *     "name": "Français",
 *     "code": "fr"
 *   },
 *   {
 *     "name": "Italiano",
 *     "code": "it"
 *   },
 *   {
 *     "name": "Deutsch",
 *     "code": "de"
 *   },
 *   {
 *     "name": "Português",
 *     "code": "pt"
 *   }
 * ]
 */
function getLangs (req, res){
	// return a copy so callers can never modify the shared list
	res.status(200).send(LANGS.map(l => ({ name: l.name, code: l.code })))
}

module.exports = {
	getLangs
}
